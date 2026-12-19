import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { loadModel } from "./model.js";
export async function create() {
  const [wasm, modelAssetBuffer] = await Promise.all([
    FilesetResolver.forVisionTasks("./wasm"),
    loadModel(
      location.hostname.endsWith(".github.io") ? undefined : "./hand.task",
    ),
  ]);
  return HandLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetBuffer, delegate: "CPU" },
    runningMode: "VIDEO",
    numHands: 2,
  });
}
