/** 按色相聚类，按像素色差加权，避免大面积灰色盖过主题色。 */
export function dominantHue(data: ArrayLike<number>) {
  const weights = new Array<number>(24).fill(0);
  let best = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b);
    const d = hi - lo;
    if (d < 22 || data[i + 3] < 128) continue;
    const hue = hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const bin = (Math.round(hue * 4) + 24) % 24;
    weights[bin] += d;
    if (weights[bin] > weights[best]) best = bin;
  }
  return weights[best] ? best * 15 : undefined;
}

export function backgroundPalette(bg: string) {
  const colors = bg.match(/#[0-9a-f]{6}\b/gi) ?? [];
  const pixels = colors.flatMap((hex) => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
    255,
  ]);
  const [r, g, b] = pixels;
  return {
    hue: dominantHue(pixels),
    light: colors.length === 1 && 0.299 * r + 0.587 * g + 0.114 * b > 158,
  };
}
