import { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { openRouterChat, type OpenRouterContentPart } from "@/lib/ai/openrouter";
import { createApiContext, jsonError, jsonOk, logApiSuccess, logApiWarning } from "@/lib/utils/api";
import { getAdminSession } from "@/lib/auth/admin";
import { parseCsv, parseBoolean, splitList, type CsvRow } from "@/lib/utils/csv";
import { slugify } from "@/lib/utils/slug";

type ImportError = {
  row: number;
  message: string;
  title?: string;
  slug?: string;
};

type CategoryOption = {
  slug: string;
  nameEn: string;
};

type AiNormalized = {
  titleEn: string;
  descriptionEn?: string;
  categorySlug?: string;
  categoryName?: string;
  tags: string[];
};

function normalizeHeader(value: string) {
  return value.trim().toLowerCase();
}

function extractJson(text: string) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  return match[0];
}

function normalizeTags(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map((tag) => String(tag ?? "").trim().toLowerCase())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return splitList(value).map((tag) => tag.toLowerCase());
  }
  return [];
}

async function normalizeRowWithAi(row: CsvRow, categories: CategoryOption[]) {
  const rawTitle =
    row.title_en || row.title || row.name || row.title_cn || row.name_cn || row.title_zh || row.name_zh || "";
  const rawDescription =
    row.description_en || row.description || row.desc || row.description_cn || row.description_zh || "";
  const rawCategory = row.category_slug || row.category_name || row.category || "";
  const rawTags = row.tags || row.keywords || row.tag || "";
  const imageUrls = splitList(row.image_urls || row.images || row.image_url || row.image || "");
  const imageUrl = imageUrls[0];
  const categoryList = categories.length
    ? categories.map((category) => `${category.nameEn} (${category.slug})`).join(", ")
    : "none";

  const prompt = [
    "Transform the product into the required ecommerce fields.",
    "Use American English. Translate Chinese if needed.",
    "If the title is missing or not in English, create a short luxury title based on the image.",
    "Choose a category from the existing list when possible; otherwise propose a new one.",
    "category_slug must be lowercase kebab-case.",
    "tags should be 3-6 short lowercase keywords.",
    "Return JSON only with keys: title_en, description_en, category_slug, category_name, tags.",
    "",
    `Title: ${rawTitle || "(none)"}`,
    `Description: ${rawDescription || "(none)"}`,
    `Category hint: ${rawCategory || "(none)"}`,
    `Tags hint: ${rawTags || "(none)"}`,
    `Existing categories: ${categoryList}`,
  ].join("\n");

  const content: OpenRouterContentPart[] = [{ type: "text", text: prompt }];
  if (imageUrl) {
    content.push({ type: "image_url", image_url: { url: imageUrl } });
  }

  const responseText = await openRouterChat({
    messages: [
      {
        role: "system",
        content: "You are a luxury ecommerce merchandiser. Respond with JSON only.",
      },
      {
        role: "user",
        content: imageUrl ? content : prompt,
      },
    ],
  });

  const jsonPayload = extractJson(responseText);
  if (!jsonPayload) {
    throw new Error("AI response did not include JSON");
  }

  const parsed = JSON.parse(jsonPayload) as Record<string, unknown>;
  const titleEn = String(parsed.title_en ?? "").trim();
  if (!titleEn) {
    throw new Error("AI response missing title_en");
  }

  const descriptionEn = String(parsed.description_en ?? "").trim();
  const categorySlug = slugify(String(parsed.category_slug ?? parsed.category ?? rawCategory ?? ""));
  const categoryName = String(parsed.category_name ?? "").trim();
  const tags = normalizeTags(parsed.tags ?? rawTags).slice(0, 8);

  const normalized: AiNormalized = {
    titleEn,
    descriptionEn: descriptionEn || undefined,
    categorySlug: categorySlug || undefined,
    categoryName: categoryName || undefined,
    tags,
  };

  const merged: CsvRow = { ...row };
  merged.title_en = normalized.titleEn;
  if (normalized.descriptionEn) merged.description_en = normalized.descriptionEn;
  if (normalized.categorySlug) merged.category_slug = normalized.categorySlug;
  if (normalized.categoryName) merged.category_name = normalized.categoryName;
  if (normalized.tags.length) merged.tags = normalized.tags.join("|");
  if (imageUrls.length) merged.image_urls = imageUrls.join("|");
  return merged;
}

function parseXlsx(buffer: ArrayBuffer): CsvRow[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = workbook.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" }) as Array<
    Array<string | number | boolean>
  >;
  if (!rows.length) return [];
  const headers = rows[0].map((cell) => normalizeHeader(String(cell ?? "")));
  return rows
    .slice(1)
    .filter((cells) => cells.some((cell) => String(cell ?? "").trim() !== ""))
    .map((cells) => {
      const record: CsvRow = {};
      headers.forEach((header, idx) => {
        record[header] = String(cells[idx] ?? "").trim();
      });
      return record;
    });
}

async function parseImportFile(file: File): Promise<CsvRow[]> {
  const name = file.name.toLowerCase();
  const isXlsx = name.endsWith(".xlsx") || name.endsWith(".xls");
  if (isXlsx) {
    const buffer = await file.arrayBuffer();
    return parseXlsx(buffer);
  }
  const text = await file.text();
  return parseCsv(text);
}

async function ensureCategory(slug: string, name?: string) {
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) return existing;
  return prisma.category.create({ data: { slug, nameEn: name ?? slug } });
}

function errorsToCsv(errors: ImportError[]) {
  const header = "row,title,slug,error";
  const lines = errors.map((error) =>
    [
      error.row,
      error.title ?? "",
      error.slug ?? "",
      `"${(error.message ?? "").replace(/"/g, "\"\"")}"`,
    ].join(","),
  );
  return [header, ...lines].join("\n");
}

export async function POST(request: Request) {
  const ctx = createApiContext(request);
  const session = await getAdminSession();
  if (!session) {
    logApiWarning(ctx, 401, { authorized: false });
    return jsonError("Unauthorized", 401, ctx, { code: "UNAUTHORIZED" });
  }

  const url = new URL(request.url);
  const aiMode = url.searchParams.get("mode") === "ai" || url.searchParams.get("ai") === "1";
  const aiEnabled = process.env.AI_IMPORT_ENABLED !== "false";
  if (aiMode && !aiEnabled) {
    logApiWarning(ctx, 400, { reason: "ai_disabled" });
    return jsonError("AI import is disabled", 400, ctx, { code: "AI_DISABLED" });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    logApiWarning(ctx, 400, { reason: "invalid_form" });
    return jsonError("Invalid form data", 400, ctx, { code: "INVALID_BODY" });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    logApiWarning(ctx, 400, { reason: "missing_file" });
    return jsonError("CSV/XLSX file is required", 400, ctx, { code: "VALIDATION_FAILED" });
  }

  const rows = await parseImportFile(file);
  if (!rows.length) {
    logApiWarning(ctx, 400, { reason: "empty_file" });
    return jsonError("Import file is empty", 400, ctx, { code: "VALIDATION_FAILED" });
  }

  if (aiMode && !process.env.OPENROUTER_API_KEY) {
    logApiWarning(ctx, 400, { reason: "missing_openrouter_key" });
    return jsonError("OPENROUTER_API_KEY is required for AI import", 400, ctx, {
      code: "AI_CONFIG_MISSING",
    });
  }

  const aiMaxRows = Number(process.env.AI_IMPORT_MAX_ROWS ?? 25);
  if (aiMode && rows.length > aiMaxRows) {
    logApiWarning(ctx, 400, { reason: "ai_row_limit", count: rows.length });
    return jsonError(`AI import supports up to ${aiMaxRows} rows per upload`, 400, ctx, {
      code: "AI_ROW_LIMIT",
    });
  }

  const categoryOptions: CategoryOption[] = aiMode
    ? await prisma.category.findMany({ select: { slug: true, nameEn: true } })
    : [];

  let created = 0;
  const errors: ImportError[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    let normalizedRow = row;
    if (aiMode) {
      try {
        normalizedRow = await normalizeRowWithAi(row, categoryOptions);
      } catch (error) {
        errors.push({
          row: index + 2,
          title: row.title_en || row.title || row.name,
          slug: row.slug,
          message: error instanceof Error ? error.message : "AI normalization failed.",
        });
        continue;
      }
    }
    const title = normalizedRow.title_en || normalizedRow.title || normalizedRow.name;
    const slugInput = normalizedRow.slug;
    const priceValue = normalizedRow.price ?? normalizedRow.price_usd ?? normalizedRow.amount;
    const currency = normalizedRow.currency || "USD";
    const description = normalizedRow.description_en || normalizedRow.description || null;
    const inventoryValue = normalizedRow.inventory ?? normalizedRow.stock ?? "0";

    if (!title || !priceValue) {
      errors.push({
        row: index + 2,
        title,
        slug: slugInput,
        message: "Missing required fields (title, price).",
      });
      continue;
    }

    const parsedPrice = Number(priceValue);
    if (!Number.isFinite(parsedPrice)) {
      errors.push({
        row: index + 2,
        title,
        slug: slugInput,
        message: "Invalid price.",
      });
      continue;
    }

    const baseSlug = slugify(slugInput ?? title);
    if (!baseSlug) {
      errors.push({
        row: index + 2,
        title,
        slug: slugInput,
        message: "Invalid slug.",
      });
      continue;
    }

    try {
      const slug = await (async () => {
        let unique = baseSlug;
        let counter = 1;
        while (await prisma.product.findUnique({ where: { slug: unique } })) {
          unique = `${baseSlug}-${counter}`;
          counter += 1;
        }
        return unique;
      })();

      const categorySlug = normalizedRow.category_slug || normalizedRow.category;
      const categoryName = normalizedRow.category_name || normalizedRow.category;
      let categoryId: string | null = null;
      if (categorySlug) {
        const category = await ensureCategory(slugify(categorySlug), categoryName);
        categoryId = category.id;
      }

      const imageUrls = splitList(normalizedRow.image_urls || normalizedRow.images);
      const tags = splitList(normalizedRow.tags);

      await prisma.product.create({
        data: {
          titleEn: title,
          slug,
          descriptionEn: description,
          categoryId,
          price: new Prisma.Decimal(parsedPrice),
          currency,
          inventory: Number(inventoryValue) || 0,
          tags,
          isNew: parseBoolean(row.is_new) ?? false,
          isBestSeller: parseBoolean(row.is_best_seller) ?? false,
          isActive: parseBoolean(row.is_active) ?? true,
          images: imageUrls.length
            ? {
                create: imageUrls.map((url, imgIndex) => ({
                  url,
                  alt: title,
                  sortOrder: imgIndex,
                  isCover: imgIndex === 0,
                })),
              }
            : undefined,
        },
      });
      created += 1;
    } catch (error) {
      errors.push({
        row: index + 2,
        title,
        slug: slugInput,
        message: error instanceof Error ? error.message : "Failed to create product.",
      });
    }
  }

  logApiSuccess(ctx, 200, { created, errors: errors.length, aiMode });
  return jsonOk(
    {
      created,
      failed: errors.length,
      errors,
      errorsCsv: errors.length ? errorsToCsv(errors) : "",
    },
    ctx,
  );
}
