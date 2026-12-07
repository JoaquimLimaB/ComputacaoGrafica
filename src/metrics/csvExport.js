/**
 * Utilitários de formatação CSV e descarga de ficheiros para o Bloco 4.
 */

const CSV_COLUMNS = [
  'maquina',
  'navegador',
  'gpu',
  'backend',
  'filtro',
  'largura',
  'altura',
  'quadros',
  'media_ms',
  'desvio_ms',
  'p95_ms',
  'fps',
];

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Converte um array de linhas de benchmark numa string CSV válida.
 * @param {Array<object>} rows
 * @returns {string}
 */
export function toCsv(rows = []) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const row of rows) {
    const line = CSV_COLUMNS.map((col) => escapeCsvCell(row[col])).join(',');
    lines.push(line);
  }
  return lines.join('\n');
}

/**
 * Dispara o download de um conteúdo de texto no navegador.
 * @param {string} text
 * @param {string} filename
 * @param {string} [mimeType]
 */
export function download(text, filename = 'benchmark.csv', mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}