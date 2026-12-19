import { loadModel } from "./src/model.js";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir(".local", { recursive: true });
await writeFile(".local/hand.task", await loadModel());
console.log("Hand landmark model verified and saved locally.");
