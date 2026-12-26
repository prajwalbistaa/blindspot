export interface RgbaColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

const NAMED_COLORS: Record<string, string> = {
  aliceblue: "#f0f8ff",
  antiquewhite: "#faebd7",
  aqua: "#00ffff",
  aquamarine: "#7fffd4",
  azure: "#f0ffff",
  beige: "#f5f5dc",
  black: "#000000",
  blue: "#0000ff",
  brown: "#a52a2a",
  coral: "#ff7f50",
  crimson: "#dc143c",
  cyan: "#00ffff",
  darkblue: "#00008b",
  darkgray: "#a9a9a9",
  darkgrey: "#a9a9a9",
  darkgreen: "#006400",
  darkred: "#8b0000",
  darkslategray: "#2f4f4f",
  dimgray: "#696969",
  dimgrey: "#696969",
  dodgerblue: "#1e90ff",
  firebrick: "#b22222",
  floralwhite: "#fffaf0",
  forestgreen: "#228b22",
  fuchsia: "#ff00ff",
  gainsboro: "#dcdcdc",
  ghostwhite: "#f8f8ff",
  gold: "#ffd700",
  gray: "#808080",
  grey: "#808080",
  green: "#008000",
  honeydew: "#f0fff0",
  hotpink: "#ff69b4",
  indianred: "#cd5c5c",
  indigo: "#4b0082",
  ivory: "#fffff0",
  khaki: "#f0e68c",
  lavender: "#e6e6fa",
  lightblue: "#add8e6",
  lightcoral: "#f08080",
  lightcyan: "#e0ffff",
  lightgray: "#d3d3d3",
  lightgrey: "#d3d3d3",
  lightgreen: "#90ee90",
  lightpink: "#ffb6c1",
  lightsalmon: "#ffa07a",
  lightseagreen: "#20b2aa",
  lightskyblue: "#87cefa",
  lightslategray: "#778899",
  lightsteelblue: "#b0c4de",
  lightyellow: "#ffffe0",
  lime: "#00ff00",
  limegreen: "#32cd32",
  linen: "#faf0e6",
  magenta: "#ff00ff",
  maroon: "#800000",
  mediumblue: "#0000cd",
  midnightblue: "#191970",
  mintcream: "#f5fffa",
  mistyrose: "#ffe4e1",
  navy: "#000080",
  oldlace: "#fdf5e6",
  olive: "#808000",
  orange: "#ffa500",
  orangered: "#ff4500",
  orchid: "#da70d6",
  palegreen: "#98fb98",
  pink: "#ffc0cb",
  plum: "#dda0dd",
  purple: "#800080",
  rebeccapurple: "#663399",
  red: "#ff0000",
  rosybrown: "#bc8f8f",
  royalblue: "#4169e1",
  salmon: "#fa8072",
  seagreen: "#2e8b57",
  seashell: "#fff5ee",
  sienna: "#a0522d",
  silver: "#c0c0c0",
  skyblue: "#87ceeb",
  slateblue: "#6a5acd",
  slategray: "#708090",
  slategrey: "#708090",
  snow: "#fffafa",
  springgreen: "#00ff7f",
  steelblue: "#4682b4",
  tan: "#d2b48c",
  teal: "#008080",
  tomato: "#ff6347",
  turquoise: "#40e0d0",
  violet: "#ee82ee",
  wheat: "#f5deb3",
  white: "#ffffff",
  whitesmoke: "#f5f5f5",
  yellow: "#ffff00",
  yellowgreen: "#9acd32",
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360 / 360;
  const sat = Math.max(0, Math.min(1, s));
  const lit = Math.max(0, Math.min(1, l));
  if (sat === 0) {
    const v = clampByte(lit * 255);
    return { r: v, g: v, b: v };
  }
  const q = lit < 0.5 ? lit * (1 + sat) : lit + sat - lit * sat;
  const p = 2 * lit - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: clampByte(hue2rgb(hue + 1 / 3) * 255),
    g: clampByte(hue2rgb(hue) * 255),
    b: clampByte(hue2rgb(hue - 1 / 3) * 255),
  };
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return { h: 0, s: 0, l };
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

export function parseCssColor(rawInput: string | undefined): RgbaColor | null {
  if (!rawInput) return null;
  let s = rawInput.trim().toLowerCase();
  if (!s || s === "inherit" || s === "initial" || s === "unset" || s === "currentcolor") {
    return null;
  }
  if (s === "transparent") {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  if (NAMED_COLORS[s]) {
    s = NAMED_COLORS[s];
  }

  // Hex
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a };
    }
    return null;
  }

  // rgb() / rgba()
  const rgbMatch = s.match(/^rgba?\(\s*([^\)]+)\s*\)$/);
  if (rgbMatch) {
    const parts = rgbMatch[1].replace(/\//g, ",").split(/[\s,]+/).filter(Boolean);
    if (parts.length >= 3) {
      const parseChannel = (p: string) =>
        p.endsWith("%") ? (parseFloat(p) / 100) * 255 : parseFloat(p);
      const r = clampByte(parseChannel(parts[0]));
      const g = clampByte(parseChannel(parts[1]));
      const b = clampByte(parseChannel(parts[2]));
      const a = parts[3] !== undefined
        ? parts[3].endsWith("%")
          ? parseFloat(parts[3]) / 100
          : parseFloat(parts[3])
        : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a: Math.max(0, Math.min(1, a)) };
    }
  }

  // hsl() / hsla()
  const hslMatch = s.match(/^hsla?\(\s*([^\)]+)\s*\)$/);
  if (hslMatch) {
    const parts = hslMatch[1].replace(/\//g, ",").split(/[\s,]+/).filter(Boolean);
    if (parts.length >= 3) {
      const h = parseFloat(parts[0]);
      const sat = parseFloat(parts[1]) / 100;
      const lit = parseFloat(parts[2]) / 100;
      const a = parts[3] !== undefined ? parseFloat(parts[3]) : 1;
      if ([h, sat, lit, a].some(Number.isNaN)) return null;
      const { r, g, b } = hslToRgb(h, sat, lit);
      return { r, g, b, a: Math.max(0, Math.min(1, a)) };
    }
  }

  return null;
}

export function extractColorTokenFromBackground(bgValue: string | undefined): RgbaColor | null {
  if (!bgValue) return null;
  const trimmed = bgValue.trim();
  if (trimmed.includes("gradient(")) {
    const match = trimmed.match(/#[0-9a-fA-F]{3,8}|rgba?\([^\)]+\)|hsla?\([^\)]+\)/);
    return match ? parseCssColor(match[0]) : null;
  }
  const tokens = trimmed.split(/\s+/);
  for (const token of tokens) {
    const parsed = parseCssColor(token);
    if (parsed) return parsed;
  }
  return parseCssColor(trimmed);
}

export function compositeOver(fg: RgbaColor, bg: RgbaColor): RgbaColor {
  const a = fg.a + bg.a * (1 - fg.a);
  if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
  return {
    r: clampByte((fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a),
    g: clampByte((fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a),
    b: clampByte((fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a),
    a,
  };
}

export function relativeLuminance(c: RgbaColor): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

export function contrastRatio(fg: RgbaColor, bg: RgbaColor): number {
  const effectiveBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const effectiveFg = fg.a < 1 ? compositeOver(fg, effectiveBg) : fg;
  const l1 = relativeLuminance(effectiveFg);
  const l2 = relativeLuminance(effectiveBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function rgbaToHex(c: RgbaColor): string {
  const hex = (n: number) => clampByte(n).toString(16).padStart(2, "0");
  return `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`;
}

/**
 * Preserves the hue and saturation of `fg` while shifting lightness darker or lighter
 * until contrast against `bg` meets `targetRatio` (default 4.7 for safe WCAG AA buffer).
 */
export function adjustColorForContrast(
  fg: RgbaColor,
  bg: RgbaColor,
  targetRatio = 4.75
): { adjustedHex: string; achievedRatio: number } {
  const effectiveBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const effectiveFg = fg.a < 1 ? compositeOver(fg, effectiveBg) : fg;

  const current = contrastRatio(effectiveFg, effectiveBg);
  if (current >= targetRatio) {
    return { adjustedHex: rgbaToHex(effectiveFg), achievedRatio: current };
  }

  const bgLum = relativeLuminance(effectiveBg);
  const { h, s } = rgbToHsl(effectiveFg.r, effectiveFg.g, effectiveFg.b);

  const searchDirection = (goDarker: boolean): { hex: string; ratio: number } => {
    const startL = rgbToHsl(effectiveFg.r, effectiveFg.g, effectiveFg.b).l;
    let bestHex = goDarker ? "#0f172a" : "#f8fafc";
    let bestRatio = contrastRatio(parseCssColor(bestHex)!, effectiveBg);

    let lo = goDarker ? 0.02 : startL;
    let hi = goDarker ? startL : 0.98;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const candidate = { ...hslToRgb(h, Math.min(s, 0.85), mid), a: 1 };
      const ratio = contrastRatio(candidate, effectiveBg);
      if (ratio >= targetRatio) {
        bestHex = rgbaToHex(candidate);
        bestRatio = ratio;
        if (goDarker) lo = mid; // stay as close to original lightness as possible
        else hi = mid;
      } else {
        if (goDarker) hi = mid;
        else lo = mid;
      }
    }
    return { hex: bestHex, ratio: bestRatio };
  };

  // Prefer darkening on light backgrounds and lightening on dark backgrounds
  const primary = searchDirection(bgLum > 0.179);
  if (primary.ratio >= targetRatio) {
    return { adjustedHex: primary.hex, achievedRatio: primary.ratio };
  }
  const fallback = searchDirection(bgLum <= 0.179);
  if (fallback.ratio >= primary.ratio) {
    return { adjustedHex: fallback.hex, achievedRatio: fallback.ratio };
  }
  return { adjustedHex: primary.hex, achievedRatio: primary.ratio };
}
