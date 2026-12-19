// Distance from a link's centre segment to an axis-aligned box. Between
// successive face crossings the squared distance is quadratic in t.
export function boxGap(a, b, r, box) {
  const {
    center: [x, y],
    size: [depth, width, height],
  } = box;
  const min = [x - depth / 2, y - width / 2, 0],
    max = [x + depth / 2, y + width / 2, height];
  const p = a.toArray(),
    d = b.toArray().map((v, i) => v - p[i]);
  const times = [0, 1];
  for (let i = 0; i < 3; i++)
    if (d[i] !== 0) {
      for (const bound of [min[i], max[i]]) {
        const t = (bound - p[i]) / d[i];
        if (t > 0 && t < 1) times.push(t);
      }
    }
  times.sort((u, v) => u - v);
  let best = Infinity;
  for (let k = 1; k < times.length; k++) {
    const l = times[k - 1],
      h = times[k],
      mid = (l + h) / 2;
    let u = 0,
      v = 0;
    for (let j = 0; j < 3; j++) {
      const pos = p[j] + mid * d[j];
      if (pos >= min[j] && pos <= max[j]) continue;
      u += d[j] * (p[j] - (pos < min[j] ? min[j] : max[j]));
      v += d[j] * d[j];
    }
    const t = v ? Math.max(l, Math.min(h, -u / v)) : l;
    let squared = 0;
    for (let j = 0; j < 3; j++) {
      const pos = p[j] + t * d[j];
      squared += Math.max(0, min[j] - pos, pos - max[j]) ** 2;
    }
    best = Math.min(best, squared);
  }
  return Math.sqrt(best) - r;
}

// A single high-saturation pink tag on a tabletop stand-in. Reject ambiguous frames.
export function findTag({ width, height, data }) {
  const n = width * height,
    mask = new Uint8Array(n),
    queue = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const red = data[i * 4],
      green = data[i * 4 + 1],
      blue = data[i * 4 + 2];
    mask[i] =
      red >= 125 &&
      red - green > 65 &&
      blue - green > 30 &&
      blue >= red * 0.44 &&
      blue <= red * 1.16
        ? 1
        : 0;
  }
  const candidates = [];
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    queue[0] = i;
    mask[i] = 0;
    let count = 1,
      sx = 0,
      sy = 0,
      minX = width,
      minY = height,
      maxX = 0,
      maxY = 0;
    for (let k = 0; k < count; k++) {
      const idx = queue[k],
        x = idx % width,
        y = Math.floor(idx / width);
      sx += x;
      sy += y;
      minX = Math.min(x, minX);
      maxX = Math.max(x, maxX);
      minY = Math.min(y, minY);
      maxY = Math.max(y, maxY);
      for (const j of [
        idx - width,
        idx + width,
        x ? idx - 1 : -1,
        x < width - 1 ? idx + 1 : -1,
      ]) {
        if (mask[j]) {
          queue[count++] = j;
          mask[j] = 0;
        }
      }
    }
    if (count < n * 0.00055) continue;
    const w = maxX - minX + 1,
      h = maxY - minY + 1;
    if (
      count > n * 0.12 ||
      count / (w * h) < 0.5 ||
      w / h > 3 ||
      h / w > 3 ||
      !minX ||
      !minY ||
      maxX === width - 1 ||
      maxY === height - 1
    )
      throw Error("Unclear pink region. Tap the box centre manually.");
    candidates.push([sx / count / width, sy / count / height]);
  }
  if (candidates.length !== 1)
    throw Error("Show one bright pink tag or tap the box centre manually.");
  return candidates[0];
}
