import { Matrix4, Euler, Vector3 } from "three";
// KUKA LBR iisy 11 R1300, metres. Same transformations as assets/iisy11.urdf.
const h = Math.PI / 2;
export const rad = Math.PI / 180;
const origin = [
  [0, 0, 0.1845, 2 * h, 0, 0],
  [0, 0.1011, -0.1155, h, 0, 0],
  [0.59, 0, 0.0237, 0, 0, 0],
  [0.1139, 0, 0.0774, h, 0, -h],
  [0, 0.0507, -0.4181, 0, h, h],
  [0.0837, 0, -0.0507, h, 0, -h],
].map(([x, y, z, r, p, a]) =>
  new Matrix4()
    .makeRotationFromEuler(new Euler(r, p, a, "ZYX"))
    .setPosition(x, y, z),
);
export const limits = [
  [-185, 185],
  [-230, 50],
  [-150, 150],
  [-180, 180],
  [-110, 110],
  [-220, 220],
];
export const vmax = [200, 200, 200, 230, 260, 430];
export const point = (m, z = 0) => new Vector3(0, 0, z).applyMatrix4(m);
export function fk(q, second = false) {
  const frames = [
    second
      ? new Matrix4().makeRotationZ(Math.PI).setPosition(1.35, 0, 0)
      : new Matrix4(),
  ];
  const rz = new Matrix4();
  for (let i = 0; i < 6; i++)
    frames.push(
      frames[i]
        .clone()
        .multiply(origin[i])
        .multiply(rz.makeRotationZ(q[i] * rad)),
    );
  return frames;
}
