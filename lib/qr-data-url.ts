import qrcode from 'qrcode-generator';

/**
 * Generates a PNG data URL entirely in the browser. Used for the QR code
 * embedded in ticket emails so no third-party image service ever sees the
 * attendee's ticket URL.
 */
export function makeQrDataUrl(text: string, size = 240): string {
  if (typeof document === 'undefined') return '';

  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();

  const modules = qr.getModuleCount();
  const quietZone = 4;
  const totalModules = modules + quietZone * 2;
  const cell = Math.max(2, Math.floor(size / totalModules));
  const dimension = totalModules * cell;

  const canvas = document.createElement('canvas');
  canvas.width = dimension;
  canvas.height = dimension;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, dimension, dimension);
  ctx.fillStyle = '#000000';

  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.isDark(row, col)) {
        ctx.fillRect((col + quietZone) * cell, (row + quietZone) * cell, cell, cell);
      }
    }
  }

  return canvas.toDataURL('image/png');
}
