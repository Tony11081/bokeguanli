import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { createApiContext, jsonError, jsonOk, logApiError, logApiSuccess, logApiWarning } from "@/lib/utils/api";
import { getAdminSession } from "@/lib/auth/admin";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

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
    return jsonError("File is required", 400, ctx, { code: "VALIDATION_FAILED" });
  }

  if (!file.type.startsWith("image/")) {
    logApiWarning(ctx, 400, { reason: "invalid_type", type: file.type });
    return jsonError("Only image uploads are supported", 400, ctx, { code: "INVALID_FILE_TYPE" });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    logApiWarning(ctx, 400, { reason: "file_too_large", size: file.size });
    return jsonError("File exceeds size limit", 400, ctx, { code: "FILE_TOO_LARGE" });
  }

  try {
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filename = `${Date.now()}_${safeName}`;
    const filepath = path.join(uploadsDir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filepath, buffer);

    const url = `/uploads/${filename}`;
    logApiSuccess(ctx, 200, { url, size: file.size });
    return jsonOk({ url }, ctx);
  } catch (error) {
    logApiError(ctx, 500, error);
    return jsonError("Unable to upload file", 500, ctx, { code: "UPLOAD_FAILED" });
  }
}
