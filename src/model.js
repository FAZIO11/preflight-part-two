export const modelURL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
export const modelHash =
  "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1";
export async function loadModel(url = modelURL) {
  const res = await fetch(url);
  if (!res.ok) throw Error("Cannot load hand model");
  const bytes = new Uint8Array(await res.arrayBuffer());
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== modelHash) throw Error("Hand model checksum mismatch");
  return bytes;
}
