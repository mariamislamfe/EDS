/** An Egyptian mobile written any way (010…, +2010…, 0020 10…, Arabic digits) → "+2010xxxxxxxx", or null. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[\s\-().]/g, "");
  const m = d.match(/^(?:\+20|0020|20|0)?(1[0125]\d{8})$/);
  return m ? `+20${m[1]}` : null;
}
