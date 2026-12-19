// Accept only the team's sim_live.py format or a time + six axis export.
export const maxBytes = 2_000_000;
export function parseTrace(text) {
  if (typeof text !== "string" || text.length > maxBytes)
    throw Error("Choose a CSV under 2 MB.");
  const rows = text.trim().split(/\r?\n/);
  const header = rows.shift()?.trim();
  const axes = "t,A1,A2,A3,A4,A5,A6";
  if (header !== axes && header !== axes + ",X,Y,Z,A,B,C")
    throw Error("Expected t,A1,A2,A3,A4,A5,A6 in seconds and degrees.");
  if (rows.length < 2 || rows.length > 5000)
    throw Error("Provide 2 to 5,000 captured poses.");
  const width = header.split(",").length;
  let start,
    last = -Infinity,
    moved = false,
    initial;
  const samples = rows.map((row, i) => {
    const tokens = row.split(",");
    const fields = tokens.slice(0, 7);
    if (
      tokens.length !== width ||
      fields.some(
        (v) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()),
      )
    )
      throw Error(
        "Missing or malformed time or joint on line " + (i + 2) + ".",
      );
    const [t, ...q] = fields.map(Number);
    if (
      !Number.isFinite(t) ||
      t < 0 ||
      t > 1e9 ||
      q.some((v) => !Number.isFinite(v) || Math.abs(v) > 3600)
    )
      throw Error("Invalid time or axis on line " + (i + 2) + ".");
    if (i === 0) {
      start = t;
      initial = q;
    }
    if (t - last < 0.00001 || t - start > 300)
      throw Error("Record a single increasing timeline of up to 300 s.");
    if (q.some((v, j) => Math.abs(v - initial[j]) > 0.00001)) moved = true;
    last = t;
    return { time: t - start, q };
  });
  if (!moved)
    throw Error("All poses are identical. Record a moving simulation.");
  return samples;
}
export function closestFrame(frames, t) {
  let a = 0,
    b = frames.length - 1;
  while (a + 1 < b) {
    const i = (a + b) >> 1;
    if (frames[i].time <= t) a = i;
    else b = i;
  }
  return t - frames[a].time <= frames[b].time - t ? a : b;
}
