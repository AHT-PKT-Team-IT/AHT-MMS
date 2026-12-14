/**
 * Cloud Object Storage (Vercel Blob). Kiểm tra MIME whitelist và dung lượng (mục 10).
 */
import { put } from "@vercel/blob";
import { randomUUID } from "crypto";
import { AppError } from "@/lib/api";

export const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/plain": "txt",
};

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB || 10) * 1024 * 1024;

// Chữ ký đầu tệp (magic bytes) để không tin hoàn toàn vào Content-Type do client gửi
function matchesSignature(mime: string, head: Uint8Array): boolean {
  const hex = Array.from(head.slice(0, 8)).map((b) => b.toString(16).padStart(2, "0")).join("");
  switch (mime) {
    case "image/jpeg": return hex.startsWith("ffd8ff");
    case "image/png": return hex.startsWith("89504e47");
    case "image/webp": return hex.startsWith("52494646");
    case "application/pdf": return hex.startsWith("25504446");
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return hex.startsWith("504b0304");
    case "text/plain": return true;
    default: return false;
  }
}

export async function uploadFile(file: File, folder: string) {
  const ext = ALLOWED_MIME[file.type];
  if (!ext) throw new AppError(415, "Loại tệp không được phép. Chỉ chấp nhận ảnh JPG/PNG/WEBP, PDF, DOCX, XLSX, TXT.");
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new AppError(413, `Tệp vượt quá giới hạn ${process.env.MAX_UPLOAD_MB || 10} MB hoặc rỗng.`);
  }
  const buf = new Uint8Array(await file.arrayBuffer());
  if (!matchesSignature(file.type, buf)) throw new AppError(415, "Nội dung tệp không khớp với định dạng khai báo.");

  const storedName = `${folder}/${randomUUID()}.${ext}`;
  const blob = await put(storedName, Buffer.from(buf), {
    access: "public",
    contentType: file.type,
    addRandomSuffix: false,
  });
  return { storedFileName: storedName, url: blob.url, contentType: file.type, sizeBytes: file.size };
}
