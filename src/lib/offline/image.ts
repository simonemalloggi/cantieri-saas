"use client";

/**
 * Comprime una foto lato client: lato lungo max `maxSide` px, JPEG qualità `quality`.
 * Riduce una foto da 4-8 MB a circa 200-400 KB: invio veloce anche con poco campo.
 */
export async function compressImage(file: Blob, maxSide = 1600, quality = 0.75): Promise<Blob> {
  let source: ImageBitmap | HTMLImageElement;
  let width: number;
  let height: number;
  let release = () => {};

  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    source = bmp;
    width = bmp.width;
    height = bmp.height;
    release = () => bmp.close();
  } catch {
    const img = await loadImage(file);
    source = img;
    width = img.naturalWidth;
    height = img.naturalHeight;
  }

  try {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // eventuali trasparenze (PNG) diventano bianche
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    // libera la memoria del canvas (importante sui telefoni)
    canvas.width = 0;
    canvas.height = 0;
    return blob ?? file;
  } finally {
    release();
  }
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Foto non leggibile"));
    };
    img.src = url;
  });
}
