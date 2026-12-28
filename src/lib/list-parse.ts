/**
 * Turns a pasted (or photographed) university list into items.
 * Pure functions: shared by the server action and testable on their own.
 */

export type ParsedLine = { raw: string; qty: number; text: string };

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));

/** Same idea as the database's list_norm(): lower case, no accents, one form per Arabic letter. */
export function normalizeTerm(s: string) {
  return toLatinDigits(s)
    .toLowerCase()
    .normalize("NFC")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي") // before NFD, which would split أ into two
    .normalize("NFD").replace(/[̀-ͯ]/g, "")          // Latin accents
    .replace(/[ً-ْـ]/g, "")                      // Arabic diacritics, tatweel
    .replace(/\s+/g, " ")
    .trim();
}

// "1.", "2-", "(3)", "a)", "b- " and OCR junk like "@-" or "©-" at the start of a line
// (a letter + dash only counts when a space follows, so "X-ray film" is kept)
const BULLET = /^\s*(?:[-–—•*▪●○◦►✓✔☐□]+|\(?\d{1,3}\s*[.)\-:](?!\d)|\(?[a-z]\s*(?:[.)]|-(?=\s))|[^\p{L}\p{N}\s]{1,2}\s*-(?=\s))\s*/iu;
// quantity patterns, tried in order; group 1 is the number
const QTY: RegExp[] = [
  /(?:^|\s)(?:x|×|\*)\s*(\d{1,3})(?=\s|$)/i,                           // "x2", "× 3"
  /(?:^|\s)(\d{1,3})\s*(?:x|×|pcs?|pieces?|قطع[هة]?|قطعه|حبه|حبة)(?=\s|$)/i, // "2x", "3 pcs", "2 قطع"
  /(?:عدد|qty|quantity)\s*[:\-]?\s*(\d{1,3})/i,                       // "عدد 2", "qty: 4"
  /\(\s*(\d{1,3})\s*\)\s*$/,                                          // "... (2)"
// a bare leading number ("2 mirrors" or "10 K") is settled by the matcher, which knows the sizes
];

export function parseList(input: string, maxLines = 80): ParsedLine[] {
  const text = toLatinDigits(input).replace(/\r/g, "");
  let rows = text.split("\n");
  // one long pasted line: split on commas / semicolons instead
  if (rows.filter((r) => r.trim()).length === 1) rows = rows[0].split(/[,،;؛]/);
  const out: ParsedLine[] = [];
  for (const row of rows) {
    let line = row.replace(/\t/g, " ").trim();
    if (!line || /[:：]$/.test(line)) continue; // empty, or a heading like "First year:"
    line = line.replace(BULLET, "").replace(/\s+\.\d{1,3}$/, "").trim(); // OCR of Arabic lines puts "7." at the end as ".7"
    let qty = 1;
    for (const re of QTY) {
      const m = line.match(re);
      if (m) {
        const n = Number(m[1]);
        if (n >= 1 && n <= 999) { qty = n; line = (line.slice(0, m.index) + " " + line.slice((m.index ?? 0) + m[0].length)).trim(); }
        break;
      }
    }
    line = line.replace(/^[\s:–—-]+|[\s:–—-]+$/g, "").replace(/\s+/g, " ").slice(0, 120);
    // skip lines without at least two letters (page numbers, dividers)
    // — except "10 K" / "H-25", which is how files are written
    if ((line.match(/[a-z؀-ۿ]/gi) ?? []).length < 2 && !/^(?:[kh][\s#-]*\d{1,3}|#?\d{1,3}\s*[kh])$/i.test(line)) continue;
    out.push({ raw: row.trim().slice(0, 160), qty, text: line });
    if (out.length >= maxLines) break;
  }
  return out;
}
