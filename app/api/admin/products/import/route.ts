import { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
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

function normalizeHeader(value: string) {
  return value.trim().toLowerCase();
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

  let created = 0;
  const errors: ImportError[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const title = row.title_en || row.title || row.name;
    const slugInput = row.slug;
    const priceValue = row.price ?? row.price_usd ?? row.amount;
    const currency = row.currency || "USD";
    const description = row.description_en || row.description || null;
    const inventoryValue = row.inventory ?? row.stock ?? "0";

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

      const categorySlug = row.category_slug || row.category;
      const categoryName = row.category_name || row.category;
      let categoryId: string | null = null;
      if (categorySlug) {
        const category = await ensureCategory(slugify(categorySlug), categoryName);
        categoryId = category.id;
      }

      const imageUrls = splitList(row.image_urls || row.images);
      const tags = splitList(row.tags);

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

  logApiSuccess(ctx, 200, { created, errors: errors.length });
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
