import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url&no-inline';

GlobalWorkerOptions.workerSrc = worker;

export async function readPdfText(file: File) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useSystemFonts: false,
  });
  try {
    const doc = await task.promise;
    const lines: string[] = [];
    for (let index = 1; index <= Math.min(3, doc.numPages); index++) {
      const page = await doc.getPage(index);
      const content = await page.getTextContent();
      lines.push(content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join(''));
    }
    return lines.join('\n');
  } finally {
    await task.destroy();
  }
}
