// CSV (RFC 4180): separador coma, comillas dobles cuando hace falta, fin de línea CRLF.

const NEEDS_QUOTES = /[",\r\n]|^\s|\s$/;
// Un texto que empieza así Excel y Google Sheets lo toman como fórmula (p. ej. un nombre "=HYPERLINK(…)").
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const toCsv = (header, rows) => [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";

/** Descarga el CSV. El BOM hace que Excel lea bien los acentos y la ñ. */
export function downloadCsv(fileName, csv) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
