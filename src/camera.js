// Frame coordinates map to the demo tabletop. Neither depth nor calibration is inferred.
import { mapPlane, mapped, combine } from "./projection.js";
import { findTag } from "./obstacle.js";
export function camera(body, apply, boxMode = false) {
  body.innerHTML = `<p>Use a camera or a recording. Move a palm across the image, or click to place a marker. Only the selected point enters the simulation.</p>
 <div class="bar"><button id="startcam">Start webcam</button><button id="venue" hidden>Venue clip</button><button id="clip">Open file</button><input hidden type="file" id="upload" accept="video/*,image/*"><button id="track">Detect palm</button><button id="freeze" disabled>Pause</button></div>
 <select hidden id="devices" aria-label="Camera device"></select>
 <div id="capture"><video muted playsinline loop></video><canvas width="768" height="432"></canvas></div>
 <p id="notice" role="status">Ready for input. Camera access is optional.</p>
 <div class="bar"><button id="corners">Map four corners</button><button id="pair" disabled>Compare second view</button><label><input type="checkbox" id="bottle"> Mark a bottle</label></div>
 <p class="note">Map the same tabletop in each view, base at the top. Default uses the full grid. Assumed palm height 6 cm. Snapshots only, no depth sensing. Images stay local.</p>
 <button id="use" class="primary" disabled>Check this position</button>`;
  const $ = (id) => body.querySelector("#" + id);
  let tagFound = false;
  if (boxMode) {
    body.querySelector("p").textContent =
      "Point the camera straight down at a separate demo table. Centre a bright pink tag on the foam box. Keep the box still.";
    $("track").hidden = true;
    $("bottle").parentNode.hidden = true;
    $("pair").hidden = true;
    $("use").textContent = "Compare both routes";
    $("startcam").textContent = "Start camera";
    $("notice").textContent =
      "Choose a camera or photo, or tap the grid for a simulated box.";
    body.querySelector(".note").textContent =
      "The grid represents a 116 × 70 cm tabletop area, base at the top. Optional four-corner mapping. Check the marker location before comparing. No depth sensing.";
    $("track").insertAdjacentHTML(
      "beforebegin",
      '<button id="tag">Find pink marker</button>',
    );
    $("tag").onclick = () => {
      if (!source || selecting)
        return note("Open a camera or photo and finish any corner mapping.");
      if (!still && !video.paused) $("freeze").click();
      tagFound = false;
      mark(null);
      try {
        const raw = document.createElement("canvas");
        raw.width = 768;
        raw.height = 432;
        const c = raw.getContext("2d");
        const v = still || video,
          w = v.videoWidth || v.width,
          h = v.videoHeight || v.height;
        const scale = Math.min(768 / w, 432 / h);
        c.drawImage(
          v,
          (768 - w * scale) / 2,
          (432 - h * scale) / 2,
          w * scale,
          h * scale,
        );
        const p = findTag(c.getImageData(0, 0, 768, 432));
        tagFound = true;
        mark(p);
        note("Pink marker found. Verify the ring is centred on the box.");
      } catch (e) {
        note(e.message);
      }
    };
  } else if (location.protocol === "file:") {
    $("track").hidden = true;
    $("notice").textContent =
      "Offline file · click to place a marker. Use Start Preflight for palm detection.";
  } else if (location.hostname.endsWith(".github.io")) {
    $("notice").textContent =
      "Detect palm downloads a model from Google. Your images stay in this tab.";
  }
  $("bottle").onchange = () => {
    handMode(false);
    mark(null);
    $("track").disabled = $("bottle").checked;
    note(
      $("bottle").checked
        ? "Click the base of a bottle. Model height 25 cm."
        : "Choose a palm or place a marker.",
    );
  };
  const video = body.querySelector("video"),
    canvas = body.querySelector("canvas"),
    ctx = canvas.getContext("2d");
  let stream,
    url,
    still,
    point,
    model,
    watch = false,
    disposed = false,
    raf,
    prev = -1,
    source = "",
    loading = false,
    revision = 0;
  let first = null,
    points = [],
    transform = null,
    selecting = false,
    position = null,
    warning = "";
  const cornerLabels = ["top left", "top right", "bottom right", "bottom left"];
  function note(msg) {
    $("notice").textContent = warning || msg;
  }
  function clearMap() {
    selecting = false;
    points = [];
    transform = null;
    $("corners").textContent = "Map four corners";
  }
  $("corners").onclick = () => {
    handMode(false);
    mark(null);
    if (transform || selecting) {
      clearMap();
      note("Full grid restored. Choose a point.");
      return;
    }
    selecting = true;
    $("corners").textContent = "Cancel mapping";
    note("Mark the top left of the test rectangle.");
  };
  $("pair").onclick = () => {
    if (first) {
      first = null;
      $("pair").textContent = "Compare second view";
      $("use").textContent = "Check this position";
      mark(null);
      note("First view discarded.");
      return;
    }
    if (!position) return;
    first = position;
    handMode(false);
    clearMap();
    mark(null);
    $("pair").textContent = "Discard first view";
    $("use").textContent = "Check combined position";
    note(
      "First point saved. Switch views, map the same four corners and select the same stationary point.",
    );
  };
  if (window.stationClip && !boxMode) {
    $("venue").hidden = false;
    $("venue").onclick = async () => {
      stop();
      const rev = revision;
      video.src = window.stationClip;
      try {
        await video.play();
        if (rev !== revision) return;
        source = "Venue clip";
        $("freeze").disabled = false;
        note(
          "Recorded station. Pause and click a point for a hypothetical marker.",
        );
      } catch {
        if (!disposed) note("Clip unavailable. Open a local file instead.");
      }
    };
  }

  function mark(p) {
    point = p;
    if (!p) tagFound = false;
    warning = "";
    position = null;
    if (p) {
      const uv = transform ? transform(p) : p;
      if (!uv.every((x) => x >= 0 && x <= 1))
        warning = "Outside the mapped area. Choose a point inside.";
      else if (first) {
        const result = combine(first, mapped(uv));
        position = result.position;
        warning =
          "Views differ by " +
          (result.distance * 100).toFixed(1) +
          " cm. " +
          (position
            ? "Using their mean."
            : "Above the 5 cm demo limit. Review both inputs.");
      } else position = mapped(uv);
    }
    $("use").disabled = !position;
    $("bottle").disabled = !!first;
    $("pair").disabled = !first && !position;
  }
  function handMode(v) {
    watch = v;
    $("track").classList.toggle("tab", v);
    $("track").textContent = v ? "Tracking palm" : "Detect palm";
  }
  function stop() {
    clearMap();
    revision++;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    video.removeAttribute("src");
    video.load();
    if (url) URL.revokeObjectURL(url);
    still = null;
    source = "";
    mark(null);
    handMode(false);
    $("freeze").disabled = true;
    $("freeze").textContent = "Pause";
    $("devices").hidden = true;
  }
  async function webcam(id) {
    stop();
    const rev = revision;
    note("Waiting for camera permission…");
    try {
      const active = await navigator.mediaDevices.getUserMedia({
        video: id
          ? { deviceId: { exact: id } }
          : { width: { ideal: 1280 }, facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (disposed || rev !== revision) {
        active.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = active;
      video.srcObject = stream;
      await video.play();
      if (rev !== revision) return;
      source = "Webcam";
      $("freeze").disabled = false;
      const choices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "videoinput",
      );
      if (rev !== revision) return;
      $("devices").replaceChildren(
        ...choices.map(
          (d, i) => new Option(d.label || "Camera " + (i + 1), d.deviceId),
        ),
      );
      $("devices").hidden = choices.length < 2;
      $("devices").value = stream.getVideoTracks()[0].getSettings().deviceId;
      stream.getVideoTracks()[0].onended = () => {
        if (rev === revision) {
          stop();
          note("Camera disconnected. Choose another input.");
        }
      };
      note(
        $("track").hidden
          ? boxMode
            ? "Camera ready. Choose Find pink marker or tap the box."
            : "Camera ready. Click to place a marker."
          : "Camera ready. Select Detect palm or click the image.",
      );
    } catch {
      if (rev === revision) {
        stop();
        note(
          "Camera unavailable. Open a local photo or clip, or click the grid instead.",
        );
      }
    }
  }
  $("startcam").onclick = () => webcam();
  $("devices").onchange = (e) => webcam(e.target.value);
  $("clip").onclick = () => $("upload").click();
  $("upload").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    stop();
    let rev = revision;
    url = URL.createObjectURL(file);
    e.target.value = "";
    try {
      if (file.type.startsWith("image/")) {
        const pic = new Image();
        pic.src = url;
        await pic.decode();
        if (rev !== revision) return;
        still = pic;
        source = "Image";
      } else {
        video.src = url;
        await video.play();
        if (rev !== revision) return;
        source = "Clip";
        $("freeze").disabled = false;
      }
      note(
        $("track").hidden
          ? "Click the image to place a marker."
          : "Select Detect palm or click a location in the image.",
      );
    } catch {
      if (rev === revision) {
        stop();
        note("Cannot read this file. Try a JPEG or an H.264 MP4.");
      }
    }
  };
  $("freeze").onclick = () => {
    if (video.paused) {
      if (boxMode) {
        mark(null);
        note("Live view. Find the marker again after any change.");
      }
      video.play();
      $("freeze").textContent = "Pause";
    } else {
      video.pause();
      $("freeze").textContent = "Resume";
    }
  };
  $("track").onclick = async () => {
    if (selecting) return note("Finish mapping first.");
    if (!source) return note("Open the webcam, a clip or a photo first.");
    if (loading) return;
    if (watch) {
      handMode(false);
      mark(null);
      note("Click the frame to choose a point.");
      return;
    }
    mark(null);
    loading = true;
    let rev = revision;
    try {
      note("Loading the local hand model…");
      if (!model) {
        const { create } = await import(
          new URL("tracker.js", document.baseURI).href
        );
        const result = await create();
        if (disposed) {
          result.close();
          return;
        }
        model = result;
      }
      if (rev === revision && !$("bottle").checked) handMode(true);
    } catch {
      if (!disposed)
        note(
          "Hand model unavailable. Start the local app with its model files, or click a point manually.",
        );
    } finally {
      loading = false;
    }
  };
  canvas.onpointerdown = (e) => {
    const r = canvas.getBoundingClientRect();
    const p = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    if (selecting) {
      points.push(p);
      if (points.length < 4) {
        note("Mark the " + cornerLabels[points.length] + " corner.");
        return;
      }
      try {
        transform = mapPlane(points);
        selecting = false;
        $("corners").textContent = "Reset mapping";
        note(
          boxMode
            ? "Mapped. Find the tag or tap the centre of the box."
            : "Mapped. Click a location or detect a palm.",
        );
      } catch (err) {
        clearMap();
        note(err.message);
      }
      return;
    }
    if (boxMode) {
      tagFound = false;
      if (source && !still && !video.paused) $("freeze").click();
    }
    handMode(false);
    mark(p);
    note(
      boxMode
        ? "Manual box centre selected. Verify the ring."
        : "Manual marker selected. Press Check to take a snapshot.",
    );
  };
  $("use").onclick = () => {
    if (position)
      apply(
        position,
        (first ? "Two snapshots" : source || "Grid") +
          (tagFound
            ? " · pink marker"
            : watch
              ? " · detected palm"
              : " · manual marker"),
        canvas.toDataURL("image/jpeg", 0.75),
        $("bottle").checked,
      );
  };
  function tick(t) {
    if (disposed) return;
    ctx.fillStyle = "#101416";
    ctx.fillRect(0, 0, 768, 432);
    if (source) {
      const v = still || video;
      const w = v.videoWidth || v.width,
        h = v.videoHeight || v.height;
      const scale = Math.min(768 / w, 432 / h);
      if (w && h)
        ctx.drawImage(
          v,
          (768 - w * scale) / 2,
          (432 - h * scale) / 2,
          w * scale,
          h * scale,
        );
    } else {
      ctx.fillStyle = "#b6c3cb";
      ctx.textAlign = "center";
      ctx.font = "22px sans-serif";
      ctx.fillText(
        boxMode
          ? "Tap to place a foam box"
          : $("bottle").checked
            ? "Click to place a bottle"
            : "Click to place a hand marker",
        384,
        218,
      );
    }
    if (watch && t - prev > 90) {
      prev = t;
      try {
        const { landmarks } = model.detectForVideo(canvas, t);
        if (landmarks.length === 1) {
          const palm = landmarks[0][9];
          mark([palm.x, palm.y]);
          note("Palm detected. Hold still and press Check to take a snapshot.");
        } else {
          mark(null);
          note(
            landmarks.length
              ? "Multiple hands. Review one at a time."
              : "No palm detected. No clearance inferred.",
          );
        }
      } catch {
        handMode(false);
        mark(null);
        note("Tracking stopped. Place a marker manually.");
      }
    }
    ctx.strokeStyle = "#ffffff30";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let j = 1; j < 4; j++) {
      ctx.moveTo(j * 192, 0);
      ctx.lineTo(j * 192, 432);
      ctx.moveTo(0, j * 108);
      ctx.lineTo(768, j * 108);
    }
    ctx.stroke();
    if (points.length) {
      ctx.strokeStyle = "#ffbd62";
      ctx.lineWidth = 3;
      ctx.beginPath();
      points.forEach(([x, y], i) => {
        ctx[i ? "lineTo" : "moveTo"](x * 768, y * 432);
        ctx.fillStyle = "#ffbd62";
        ctx.fillRect(x * 768 - 5, y * 432 - 5, 10, 10);
      });
      if (transform) ctx.closePath();
      ctx.stroke();
    }
    if (point) {
      ctx.strokeStyle = "#8ef4cc";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(point[0] * 768, point[1] * 432, 28, 0, Math.PI * 2);
      ctx.stroke();
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    stop();
    model?.close();
  };
}
