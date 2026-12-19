// Fit a projective map from four ordered image points onto the unit tabletop.
export function mapPlane(corners) {
  if (corners.length !== 4) throw Error("Four corners required");
  const m = [];
  corners.forEach(([x, y], i) => {
    const [u, v] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ][i];
    const [a, b] = corners[(i + 1) % 4],
      [c, d] = corners[(i + 2) % 4];
    if ((a - x) * (d - y) - (b - y) * (c - x) < 0.003)
      throw Error("Mark a larger rectangle in clockwise order");
    m.push(
      [x, y, 1, 0, 0, 0, -x * u, -y * u, u],
      [0, 0, 0, x, y, 1, -x * v, -y * v, v],
    );
  });
  for (let i = 0; i < 8; i++) {
    let k = i;
    for (let j = i + 1; j < 8; j++)
      if (Math.abs(m[j][i]) > Math.abs(m[k][i])) k = j;
    if (Math.abs(m[k][i]) < 1e-10) throw Error("Degenerate corners");
    [m[i], m[k]] = [m[k], m[i]];
    const p = m[i][i];
    m[i] = m[i].map((x) => x / p);
    for (let j = 0; j < 8; j++)
      if (j !== i) {
        const a = m[j][i];
        for (let n = i; n < 9; n++) m[j][n] -= m[i][n] * a;
      }
  }
  const [a, b, c, d, e, f, g, h] = m.map((row) => row[8]);
  return ([x, y]) => {
    const z = g * x + h * y + 1;
    return [(a * x + b * y + c) / z, (d * x + e * y + f) / z];
  };
}
export const mapped = ([u, v]) => [0.3 + 0.7 * v, (u - 0.5) * 1.16, 0.06];
export function combine(p, q) {
  const distance = Math.hypot(p[0] - q[0], p[1] - q[1]);
  return {
    distance,
    position: distance <= 0.05 ? p.map((n, i) => (n + q[i]) / 2) : null,
  };
}
