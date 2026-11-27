import { downloadFile } from "../download.ts";

// Sel diawali = + - @ atau tab/CR bisa dibaca spreadsheet sebagai rumus. Diberi apostrof agar aman.
const RISKY = /^[=+\-@\t\r]/;

function cell(v: string | number): string {
  const s = String(v);
  return `"${(RISKY.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: (string | number)[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function downloadCsv(name: string, body: string): void {
  // BOM UTF-8 agar Excel membaca karakter non-ASCII dengan benar.
  downloadFile(name, ["\uFEFF", body], "text/csv;charset=utf-8");
}
