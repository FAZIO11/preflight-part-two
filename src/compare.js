import { check } from "./engine.js";
export const demoRoutes = [{ lift: 0 }, { lift: 24 }];
export const defaultBox = { center: [0.64, 0], size: [0.14, 0.16, 0.22] };
export function compare(routes, box) {
  if (
    !Array.isArray(routes) ||
    routes.length !== 2 ||
    !!routes[0].trace !== !!routes[1].trace
  )
    throw Error("Choose two simulator recordings.");
  const results = routes.map((path) => check({ ...path, hand: null, box }));
  for (const i of [0, -1]) {
    const [a, b] = results.map((result) => result.frames.at(i).arms[0]);
    if (
      a.q.some((v, j) => Math.abs(v - b.q[j]) > 1) ||
      a.tip.distanceTo(b.tip) > 0.01
    )
      throw Error(
        "Start or end poses differ. Select two runs from the same A to B.",
      );
  }
  const held = results.some((r) => r.issues.rate || r.issues.gap);
  const selected = held ? -1 : results.findIndex((r) => r.ok);
  return { results, selected, held };
}
