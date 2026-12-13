import { createWorker } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url&no-inline';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url&no-inline';

export async function recognizeReceipt(file: File, onProgress?: (value: number) => void) {
  // Keep image decoding and recognition bounded on smaller phones.
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  const worker = await createWorker('eng', 1, {
    workerPath, corePath, workerBlobURL: false, cacheMethod: 'none',
    langPath: new URL('/ocr', location.origin).href,
    logger: message => {
      if (message.status === 'recognizing text') onProgress?.(message.progress);
    },
  });
  try {
    const result = await worker.recognize(canvas);
    return result.data.text;
  } finally {
    await worker.terminate();
    canvas.width = canvas.height = 1;
  }
}
