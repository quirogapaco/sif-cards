export interface ParsedQrColor {
  hex: string;
  rgbString: string;
  r: number;
  g: number;
  b: number;
}

export interface QrColorPreset {
  id: 'gold' | 'white' | 'black';
  label: string;
  hex: string;
  rgb: string;
}

export const DEFAULT_QR_HEX = '#C5A059';

export const QR_COLOR_PRESETS: QrColorPreset[] = [
  { id: 'gold', label: 'Dorado', hex: '#C5A059', rgb: '197, 160, 89' },
  { id: 'white', label: 'Blanco', hex: '#FFFFFF', rgb: '255, 255, 255' },
  { id: 'black', label: 'Negro', hex: '#000000', rgb: '0, 0, 0' },
];

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/**
 * Parsea un color ingresado en formato HEX (#C5A059, C5A059, #FFF)
 * o RGB (197, 160, 89 / rgb(197, 160, 89)).
 */
export function parseQrColor(input: string): ParsedQrColor | null {
  const cleaned = input.trim();
  if (!cleaned) return null;

  // RGB: "197, 160, 89" o "rgb(197, 160, 89)"
  const rgbMatch = cleaned.match(
    /^(?:rgb\(\s*)?(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*\))?$/i
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return {
        hex: `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`,
        rgbString: `${r}, ${g}, ${b}`,
        r,
        g,
        b,
      };
    }
    return null;
  }

  // HEX: "#C5A059", "C5A059", "#FFF", "FFF"
  const hexRaw = cleaned.startsWith('#') ? cleaned.slice(1) : cleaned;
  if (/^[0-9a-fA-F]{3}$/.test(hexRaw)) {
    const r = parseInt(hexRaw[0] + hexRaw[0], 16);
    const g = parseInt(hexRaw[1] + hexRaw[1], 16);
    const b = parseInt(hexRaw[2] + hexRaw[2], 16);
    return {
      hex: `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`,
      rgbString: `${r}, ${g}, ${b}`,
      r,
      g,
      b,
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(hexRaw)) {
    const r = parseInt(hexRaw.slice(0, 2), 16);
    const g = parseInt(hexRaw.slice(2, 4), 16);
    const b = parseInt(hexRaw.slice(4, 6), 16);
    return {
      hex: `#${hexRaw.toUpperCase()}`,
      rgbString: `${r}, ${g}, ${b}`,
      r,
      g,
      b,
    };
  }

  return null;
}
