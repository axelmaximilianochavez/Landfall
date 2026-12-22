import qrcode from 'qrcode-generator';

// Empty border around the code. Scanners need 4 squares to find it.
const BORDER = 4;

/**
 * Text as a QR code, ready to draw: an SVG path of the dark squares, in a
 * `size` x `size` box with the empty border included. Made on the phone, so
 * an invite link never goes to a QR website.
 */
export function qrCode(text: string): { size: number; path: string } {
  const qr = qrcode(0, 'M'); // 0: the smallest code that fits
  qr.addData(text);
  qr.make();

  const count = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!qr.isDark(row, col)) continue;
      // One rectangle per run of dark squares keeps the path short.
      const start = col;
      while (col + 1 < count && qr.isDark(row, col + 1)) col++;
      const width = col - start + 1;
      path += `M${start + BORDER} ${row + BORDER}h${width}v1h-${width}z`;
    }
  }
  return { size: count + BORDER * 2, path };
}
