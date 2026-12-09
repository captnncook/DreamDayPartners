import sharp from "sharp";
import { randomUUID } from "node:crypto";

export async function preparePhoto(file: FormDataEntryValue, size: number) {
  if (!(file instanceof File) || !file.size || file.size > 8 * 1024 * 1024) throw new Error();
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40000000 });
  const { format } = await image.metadata();
  if (!["jpeg", "webp", "png"].includes(format ?? "")) throw new Error();
  const bytes = await image.rotate().resize(size, size, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82 }).toBuffer();
  return { bytes: new Uint8Array(bytes), version: randomUUID() };
}
