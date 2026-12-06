/**
 * Browser-only: downscales an image so its long edge is at most `maxEdge` and
 * re-encodes it (WebP, or JPEG where WebP encoding isn't supported). Small images
 * in a supported format are returned unchanged.
 */
export async function downscaleImage(file: File, maxEdge: number, keepBelowBytes = 2_000_000) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const supported = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
    if (scale === 1 && supported && file.size <= keepBelowBytes) return file;

    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // transparent areas become white rather than black in JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const encode = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    let blob = await encode("image/webp");
    if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg");
    return blob ?? file;
  } finally {
    bitmap.close();
  }
}
