// QR codes for the passport, drawn by us from the module matrix so they stay
// in the atlas palette and work offline. The encoder is loaded only when the
// passport panel needs it (dynamic import), never on the urgent path.

export type QrMatrix = boolean[][];

/** Error correction M: survives a scuffed tag, still small for a short URL. */
export async function qrMatrix(text: string): Promise<QrMatrix> {
  const { default: qrcode } = await import("qrcode-generator");
  const qr = qrcode(0, "M");
  qr.addData(text, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** One path for all dark modules, in module units (1×1 squares). */
export function qrPath(matrix: QrMatrix, margin = 4): string {
  const parts: string[] = [];
  matrix.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      if (!row[c]) { c += 1; continue; }
      const start = c;
      while (c < row.length && row[c]) c += 1;
      parts.push(`M${start + margin} ${r + margin}h${c - start}v1h${start - c}z`);
    }
  });
  return parts.join("");
}

/** Standalone SVG file: ink on paper, quiet zone of four modules. */
export function qrSvg(matrix: QrMatrix, { ink = "#142f28", paper = "#ffffff", margin = 4, size = 512 } = {}): string {
  const total = matrix.length + margin * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${paper}"/><path d="${qrPath(matrix, margin)}" fill="${ink}"/></svg>`;
}

/** PNG for printing elsewhere; `scale` pixels per module keeps edges sharp. */
export function qrPng(matrix: QrMatrix, { ink = "#142f28", paper = "#ffffff", margin = 4, scale = 16 } = {}): string {
  const total = matrix.length + margin * 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = total * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ink;
  matrix.forEach((row, r) => row.forEach((dark, c) => { if (dark) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale); }));
  return canvas.toDataURL("image/png");
}

export function downloadFile(href: string, name: string): void {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
