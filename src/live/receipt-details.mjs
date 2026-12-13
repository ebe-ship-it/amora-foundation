const unique = values => {
  const matches = [...new Set(values)];
  return matches.length === 1 ? matches[0] : "";
};

function toDate(day, month, year) {
  const yyyy = year.length === 2 ? "20" + year : year;
  const text = [yyyy, month.padStart(2,"0"), day.padStart(2,"0")].join("-");
  const date = new Date(text + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === text ? text : "";
}

// Match labeled fields only. When an image has conflicting amounts or dates, leave the field blank.
export function readReceiptFields(text) {
  const input = text.replace(/[^\S\n]+/g, " ");
  const amount = unique(Array.from(input.matchAll(
    /\b(?:amount(?: paid| sent)?|total paid|paid amount|umelipa|umetuma)\s*[:=-]?\s*(?:(?:TZS|TSh)\.?\s*)?(\d{1,3}(?:[ ,]\d{3})+|\d{1,10})(?:\.00)?(?=\s|$)/gi,
  ), match => match[1].replace(/[ ,]/g,"")).filter(value => +value > 0 && +value <= 1000000000));
  const reference = unique(Array.from(input.matchAll(
    /\b(?:transaction\s*(?:reference|id|code|number)|receipt\s*(?:no\.?|number)|(?:ref|rejea)\.?)(?:[ :#=-]+|\n\s*)([A-Z0-9-]{5,40})\b/gi,
  ), match => match[1].toUpperCase()));
  const dates = [];
  for (const match of input.matchAll(/\b(?:date|tarehe)\s*[:=-]?\s*(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})\b/gi)) {
    dates.push(toDate(match[1],match[2],match[3]));
  }
  for (const match of input.matchAll(/\b(?:date|tarehe)\s*[:=-]?\s*(\d{4})-(\d{2})-(\d{2})\b/gi)) {
    dates.push(toDate(match[3],match[2],match[1]));
  }
  return { amount, reference, date: unique(dates.filter(Boolean)) };
}

export async function extractReceiptDetails(file, { onProgress } = {}) {
  if (file.type === "application/pdf") {
    const { readPdfText } = await import("./receipt-pdf.ts");
    return readReceiptFields(await readPdfText(file));
  }
  const { recognizeReceipt } = await import("./receipt-image.ts");
  return readReceiptFields(await recognizeReceipt(file, onProgress));
}
