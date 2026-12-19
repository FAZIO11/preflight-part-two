import { build } from "esbuild";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  copyFileSync,
} from "node:fs";
mkdirSync("dist", { recursive: true });
const bundle = async (entry, format = "iife") =>
  (
    await build({
      entryPoints: [entry],
      format,
      minify: true,
      bundle: true,
      write: false,
      loader: { ".bin": "binary", ".csv": "text", ".woff2": "dataurl" },
    })
  ).outputFiles[0].text;
let page = readFileSync("src/index.html", "utf8");
if (existsSync(".local/station.mp4") && process.env.INCLUDE_STATION === "1") {
  page = page.replace(
    "/*APP*/",
    "window.stationClip='data:video/mp4;base64," +
      readFileSync(".local/station.mp4").toString("base64") +
      "';/*APP*/",
  );
}
const js = await bundle("src/app.js");
const css = await bundle("src/ui.css");
writeFileSync(
  "dist/index.html",
  page
    .replace("/*STYLE*/", () => css)
    .replace("/*APP*/", () => js.replaceAll("</script", "<\\/script")),
);
writeFileSync("dist/tracker.js", await bundle("src/tracker.js", "esm"));
const root = "node_modules/@mediapipe/tasks-vision/wasm/";
mkdirSync("dist/wasm", { recursive: true });
for (const name of [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
])
  copyFileSync(root + name, "dist/wasm/" + name);
if (existsSync(".local/hand.task"))
  copyFileSync(".local/hand.task", "dist/hand.task");
const sources = [
  "three",
  "lucide",
  "@mediapipe/tasks-vision",
  "@fontsource-variable/manrope",
  "@fontsource-variable/space-grotesk",
];
writeFileSync(
  "dist/NOTICE.txt",
  [
    "Robot meshes adapted from KUKA robot descriptions under Apache-2.0.",
    readFileSync("assets/LICENSE-Apache-2.0.txt", "utf8"),
    ...sources.map(
      (name) =>
        name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
    ),
  ].join("\n\n"),
);
