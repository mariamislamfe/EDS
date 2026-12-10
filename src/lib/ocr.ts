"use client";
/**
 * Reads the text of a photographed list on the visitor's own device (Tesseract, free).
 * The library (~60 KB) is only downloaded when someone picks a photo; the reading engine and
 * the English + Arabic data come from the jsDelivr CDN the first time and are cached after that.
 * Printed lists read well; handwriting much less so — the text is shown for the student to fix.
 */
export async function readListPhoto(file: File, onProgress: (pct: number, stage: string) => void): Promise<string> {
  const image = await shrink(file);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["eng", "ara"], 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress(Math.round(30 + m.progress * 70), "Reading the photo…");
      else onProgress(Math.round(m.progress * 30), "Getting the reader ready (first time only)…");
    },
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  } finally {
    await worker.terminate();
  }
}

/** Phone photos are huge; 1800 px on the long side reads just as well and much faster. */
async function shrink(file: File): Promise<Blob | File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    if (scale === 1) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("resize failed"))), "image/jpeg", 0.9));
  } catch {
    return file;
  }
}
