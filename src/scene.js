import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import geom from "../assets/iisy.bin";
import meta from "../assets/mesh.json";
import { fk } from "./kinematics.js";
const V = (...p) => new T.Vector3(...p);
const red = 0xff625f,
  mint = 0x8ef4cc;
function solid(color, roughness = 0.5, metalness = 0.1) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
function flat(color, opacity = 1) {
  return new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
  });
}
function mesh(group, g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  group.add(o);
  o.castShadow = m.isMeshStandardMaterial;
  o.receiveShadow = true;
  return o;
}
function rounded(g, mat, x, y, z, w, b, h, r = 0.008) {
  return mesh(g, new RoundedBoxGeometry(w, b, h, 3, r), mat, x, y, z);
}
const data = {};
let pos = geom.byteOffset;
for (const [name, n, l] of meta) {
  const raw = new Int16Array(geom.buffer, pos, n * 6);
  pos += 12 * n;
  const points = new Float32Array(n * 3),
    normals = new Float32Array(n * 3);
  for (let j = 0; j < n * 3; j++) {
    const ix = Math.floor(j / 3) * 6 + (j % 3);
    points[j] = raw[ix] / 10000;
    normals[j] = raw[ix + 3] / 10000;
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.BufferAttribute(points, 3));
  shape.setAttribute("normal", new T.BufferAttribute(normals, 3));
  shape.setIndex(
    new T.BufferAttribute(new Uint32Array(geom.buffer, pos, l), 1),
  );
  pos += 4 * l;
  data[name] = shape;
}
function robot(scene) {
  const body = solid(0xf3f2ec, 0.35, 0.12),
    cap = solid(0xff650b, 0.38, 0.05),
    dark = solid(0x303438, 0.42, 0.5);
  const group = new T.Group();
  scene.add(group);
  const parts = Array.from({ length: 7 }, (_, j) => {
    const name = j ? "link_" + j : "base_link";
    const part = mesh(group, data[name], j === 6 ? dark : body);
    if (data[name + "_cap"]) mesh(part, data[name + "_cap"], cap);
    part.matrixAutoUpdate = false;
    return part;
  });
  const tip = parts[6];
  const band = mesh(
    tip,
    new T.CylinderGeometry(0.062, 0.062, 0.009, 42),
    flat(mint),
    0,
    0,
    -0.075,
  );
  band.rotation.x = Math.PI / 2;
  rounded(tip, dark, 0, 0, -0.115, 0.078, 0.074, 0.04);
  rounded(tip, solid(0xc7cacc), 0, 0, -0.168, 0.069, 0.069, 0.072);
  for (const y of [-0.021, 0.021]) {
    rounded(tip, dark, 0, y, -0.232, 0.028, 0.014, 0.062, 0.002);
    rounded(
      tip,
      solid(0xff680e),
      0,
      y * 0.72,
      -0.253,
      0.024,
      0.004,
      0.016,
      0.001,
    );
  }
  return (q, j) => {
    group.visible = !!q;
    if (!q) return;
    fk(q, !!j).forEach((m, i) => {
      parts[i].matrix.copy(m);
      parts[i].matrixWorldNeedsUpdate = true;
    });
  };
}
function glove(scene) {
  const group = new T.Group();
  scene.add(group);
  const skin = solid(0xabc2d6, 0.62, 0.02);
  rounded(group, skin, 0.003, 0, 0.064, 0.113, 0.108, 0.049, 0.023);
  for (const [j, len] of [0.078, 0.097, 0.106, 0.094].entries()) {
    const y = (j - 1.5) * 0.025;
    rounded(
      group,
      skin,
      -0.035 - len / 2,
      y,
      0.063,
      len,
      0.023,
      0.026,
      0.011,
    ).rotation.z = (1.5 - j) * 0.07;
  }
  rounded(
    group,
    skin,
    0.001,
    0.061,
    0.055,
    0.085,
    0.031,
    0.032,
    0.015,
  ).rotation.z = -0.63;
  rounded(group, solid(0x283543), 0.142, 0, 0.066, 0.19, 0.092, 0.084, 0.028);
  rounded(group, solid(0x5b7187), 0.069, 0, 0.065, 0.024, 0.094, 0.078, 0.013);
  return group;
}
export function createScene(el, onMove, onFinish) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  const canvas = renderer.domElement;
  el.appendChild(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.02, 40);
  camera.up.set(0, 0, 1);
  const env = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer);
  world.environment = pm.fromScene(env).texture;
  world.environmentIntensity = 0.5;
  env.dispose();
  pm.dispose();
  const key = new T.DirectionalLight(0xfff1e1, 1.78);
  key.position.set(1.3, -1.7, 3.3);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -2,
    right: 2,
    bottom: -2,
    top: 2,
    near: 0.1,
    far: 9,
  });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.002;
  const fill = new T.DirectionalLight(0xc4ddff, 1.1);
  fill.position.set(-2, 2, 1.8);
  world.add(key, fill);
  const arms = [robot(world), robot(world)];
  const bench = new T.Group();
  world.add(bench);
  rounded(
    bench,
    solid(0x383f44, 0.85, 0.12),
    0,
    0,
    -0.041,
    1.7,
    1.68,
    0.08,
    0.025,
  );
  rounded(bench, solid(0x161b20), 0, 0, -0.093, 1.67, 1.65, 0.05, 0.016);
  const grid = new T.GridHelper(1.64, 32, 0x777f83, 0x717a80);
  grid.material.transparent = true;
  grid.material.opacity = 0.34;
  bench.add(grid);
  grid.rotation.x = Math.PI / 2;
  for (const x of [-0.77, 0.77])
    for (const y of [-0.76, 0.76]) {
      const bolt = mesh(
        bench,
        new T.CylinderGeometry(0.019, 0.019, 0.006, 16),
        solid(0x686d70, 0.4, 0.6),
        x,
        y,
        0.002,
      );
      bolt.rotation.x = Math.PI / 2;
    }
  const box = new T.Group();
  world.add(box);
  rounded(box, solid(0xe6c781, 0.88, 0), 0, 0, 0.5, 1, 1, 1, 0.04);
  rounded(box, solid(0xf41493, 0.8, 0), 0, 0, 1.003, 0.44, 0.44, 0.009, 0.003);
  const endpoints = ["A", "B"].map((name) => {
    const label = document.createElement("span");
    label.className = "endpoint";
    label.textContent = name;
    label.hidden = true;
    el.appendChild(label);
    return label;
  });
  const bottle = new T.Group();
  world.add(bottle);
  function cylinder(z, h, r1, r2, mat) {
    mesh(
      bottle,
      new T.CylinderGeometry(r1, r2, h, 40),
      mat,
      0,
      0,
      z,
    ).rotation.x = Math.PI / 2;
  }
  const teal = solid(0x1989b2, 0.28, 0.34);
  cylinder(0.095, 0.19, 0.044, 0.044, teal);
  cylinder(0.204, 0.028, 0.022, 0.044, teal);
  cylinder(0.231, 0.026, 0.023, 0.023, solid(0x222b32));
  cylinder(0.123, 0.045, 0.0445, 0.0445, solid(0xd5edf1));
  cylinder(0.089, 0.009, 0.0445, 0.0445, solid(0xff7823));
  const hand = glove(world),
    zone = new T.Group();
  world.add(zone);
  const disk = mesh(
    zone,
    new T.CircleGeometry(0.172, 80),
    flat(red, 0.12),
    0,
    0,
    0.004,
  );
  const edge = mesh(
    zone,
    new T.RingGeometry(0.169, 0.172, 80),
    flat(red, 0.9),
    0,
    0,
    0.005,
  );
  const sensor = mesh(
    zone,
    new T.SphereGeometry(0.065, 24, 16),
    flat(red, 0.17),
    0,
    0,
    0.06,
  );
  const marker = document.querySelector("#chip");
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.enablePan = false;
  controls.minDistance = 0.7;
  controls.maxDistance = 6;
  let dirty = true,
    dual = false,
    original,
    current,
    frame,
    down = false,
    overhead = false;
  controls.addEventListener("change", () => (dirty = true));
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight;
    renderer.setSize(w, h);
    const refit = camera.aspect < 1.15 !== w / h < 1.15;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (refit && current) home(overhead);
    dirty = true;
  }
  new ResizeObserver(resize).observe(el);
  resize();
  function home(top = false) {
    overhead = top;
    const c = dual ? 0.68 : 0.325;
    controls.target.set(c, 0, 0.385);
    const k = Math.max(1, 1.15 / camera.aspect) * (dual ? 1.17 : 1);
    camera.position.set(
      ...(top
        ? [c + 0.001, 0, 2.72 * k]
        : [c + 1.37 * k, -1.78 * k, 0.37 + 1.12 * k]),
    );
    controls.update();
    dirty = true;
  }
  home();
  const lines = new T.Group();
  world.add(lines);
  function path(frames, j, color, old = false) {
    const points = frames
      .map((f) => f.arms[j].tip)
      .filter((v, i, ps) => !i || v.distanceTo(ps[i - 1]) > 0.000001);
    if (points.length < 2) return;
    const curve = new T.CatmullRomCurve3(points);
    if (current.plan.trace) {
      const line = new T.Line(
        new T.BufferGeometry().setFromPoints(points),
        new T.LineBasicMaterial({ color, depthTest: false }),
      );
      line.renderOrder = 3;
      lines.add(line);
    } else {
      const tube = mesh(
        lines,
        new T.TubeGeometry(curve, 150, old ? 0.003 : 0.0055, 8, false),
        flat(color, old ? 0.6 : 1),
      );
      tube.material.depthTest = false;
      tube.renderOrder = 3;
    }
    for (const p of [points[0], points.at(-1)]) {
      mesh(
        lines,
        new T.RingGeometry(0.056, 0.061, 40),
        flat(color, 0.75),
        p.x,
        p.y,
        0.004,
      );
      mesh(
        lines,
        new T.SphereGeometry(0.011, 16, 10),
        flat(color),
        p.x,
        p.y,
        p.z,
      );
    }
  }
  function draw(r, prev) {
    current = r;
    original = prev;
    if (dual !== r.plan.dual) {
      dual = r.plan.dual;
      home();
    }
    bench.scale.x = dual ? 1.44 : 1;
    bench.position.x = dual ? 0.675 : 0.374;
    box.visible = !!r.plan.box;
    if (box.visible) {
      box.position.set(...r.plan.box.center, 0);
      box.scale.set(...r.plan.box.size);
    }
    hand.visible = !!r.plan.hand;
    bottle.visible = !!r.plan.bottle;
    zone.visible = hand.visible || bottle.visible;
    sensor.visible = hand.visible;
    if (bottle.visible) {
      bottle.position.set(...r.plan.bottle, 0);
      zone.position.copy(bottle.position);
      for (const m of [edge, disk])
        m.material.color.set(r.issues.bottle ? red : mint);
    }
    if (hand.visible) {
      const [x, y] = r.plan.hand;
      hand.position.set(x, y, 0);
      zone.position.copy(hand.position);
      for (const m of [edge, disk, sensor])
        m.material.color.set(r.issues.hand ? red : mint);
    }
    for (const item of lines.children) {
      item.geometry.dispose();
      item.material.dispose();
    }
    lines.clear();
    if (prev && !prev.plan.dual) path(prev.frames, 0, red, true);
    path(r.frames, 0, r.ok ? mint : red);
    if (dual) path(r.frames, 1, 0x91bdff);
    at(r.focus);
  }
  function at(i) {
    frame = i;
    arms.forEach((apply, j) => apply(current.frames[i].arms[j]?.q, j));
    dirty = true;
  }
  const ray = new T.Raycaster(),
    plane = new T.Plane(V(0, 0, 1), -0.06);
  function xy(e) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - box.left) / box.width) * 2 - 1,
        y: 1 - ((e.clientY - box.top) / box.height) * 2,
      },
      camera,
    );
    return ray.ray.intersectPlane(plane, V());
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!zone.visible) return;
      const p = xy(e);
      if (
        !p ||
        Math.hypot(p.x - zone.position.x, p.y - zone.position.y) > 0.185
      )
        return;
      down = true;
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
    },
    true,
  );
  canvas.addEventListener("pointermove", (e) => {
    if (!zone.visible) return;
    const p = xy(e);
    if (!p) return;
    canvas.style.cursor = down
      ? "grabbing"
      : Math.hypot(p.x - zone.position.x, p.y - zone.position.y) < 0.185
        ? "grab"
        : "move";
    if (down)
      onMove([
        Math.min(1, Math.max(0.24, p.x)),
        Math.max(-0.61, Math.min(0.61, p.y)),
        0.06,
      ]);
  });
  for (const name of ["pointercancel", "pointerup", "lostpointercapture"])
    canvas.addEventListener(name, () => {
      if (down) {
        down = false;
        controls.enabled = true;
        onFinish();
      }
    });
  return {
    draw,
    at,
    home,
    top: () => home(!overhead),
    render() {
      if (!dirty || !current) return;
      dirty = false;
      renderer.render(world, camera);
      endpoints.forEach((label, i) => {
        const v = current.frames
          .at(i ? -1 : 0)
          .arms[0].tip.clone()
          .project(camera);
        label.hidden = !current.plan.compare || v.z > 1 || v.z < -1;
        label.style.left = (v.x + 1) * 50 + "%";
        label.style.top = (1 - v.y) * 50 + "%";
      });
      const visible =
        frame === current.focus &&
        !current.plan.trace &&
        (current.plan.hand || current.plan.dual || current.plan.bottle);
      marker.hidden = !visible;
      if (visible) {
        const v = current.frames[frame].arms[0].tip.clone().project(camera);
        marker.style.left =
          Math.max(
            80,
            Math.min(
              el.clientWidth - 85,
              ((v.x + 1) * el.clientWidth) / 2 + 72,
            ),
          ) + "px";
        marker.style.top =
          Math.max(
            95,
            Math.min(
              el.clientHeight - 154,
              ((1 - v.y) * el.clientHeight) / 2 - 60,
            ),
          ) + "px";
        marker.className = current.ok ? "clear" : "";
        const gap =
          current.nearest[
            current.plan.dual ? "arms" : current.plan.bottle ? "bottle" : "hand"
          ];
        marker.textContent =
          gap < 0 ? "Overlap" : (gap * 100).toFixed(1) + " cm";
      }
    },
  };
}
