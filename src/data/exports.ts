export type ExportValue = string | number | boolean | null | undefined;
export type ExportRow = Record<string, ExportValue>;

function csvCell(value: ExportValue) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

export function serializeCsvExport(rows: readonly ExportRow[]) {
  if (rows.length === 0) {
    return "";
  }

  const headers = Object.keys(rows[0] ?? {});
  return [
    headers.map(csvCell).join(","),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(",")),
  ].join("\r\n");
}

export function serializeJsonExport(rows: readonly ExportRow[]) {
  return JSON.stringify(rows, null, 2);
}
