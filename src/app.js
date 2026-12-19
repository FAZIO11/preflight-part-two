import { routeDemo } from "./route-demo.js";
import { runDialog } from "./import-run.js";
import { closestFrame } from "./trace.js";
import {
  Box,
  ListChecks,
  History,
  CircleHelp,
  Maximize,
  View,
  Focus,
  Video,
  Play,
  Pause,
  Crosshair,
  ChevronDown,
  Bookmark,
  RotateCcw,
  X,
  TriangleAlert,
  CircleCheck,
  ShieldCheck,
  CircleX,
  Route,
  ArrowRight,
  Sparkles,
  Download,
  Check,
  Move,
} from "lucide";
import {
  baseline,
  examples,
  check,
  replan,
  benchmark,
  cases,
} from "./engine.js";
import { createScene } from "./scene.js";
import { camera } from "./camera.js";
const icons = {
  Box,
  ListChecks,
  History,
  CircleHelp,
  Maximize,
  View,
  Focus,
  Video,
  Play,
  Pause,
  Crosshair,
  ChevronDown,
  Bookmark,
  RotateCcw,
  X,
  TriangleAlert,
  CircleCheck,
  ShieldCheck,
  CircleX,
  Route,
  ArrowRight,
  Sparkles,
  Download,
  Check,
  Move,
};
const icon = (name) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[name]
    .map(
      ([tag, attrs]) =>
        "<" +
        tag +
        " " +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("") +
  "</svg>";
const $ = (id) => document.getElementById(id),
  html = (id, s) => ($(id).innerHTML = s);
document
  .querySelectorAll("i[data-i]")
  .forEach((i) => (i.outerHTML = icon(i.dataset.i)));
let state,
  original,
  r,
  scene,
  still,
  source,
  play = false,
  time = 0,
  rate = 0.5,
  cleanup,
  timer,
  logs = [],
  revision = 0;
try {
  logs = JSON.parse(localStorage.getItem("preflight-1") || "[]");
  if (!Array.isArray(logs)) logs = [];
} catch {}
$("count").textContent = logs.length;
function toast(s) {
  clearTimeout(timer);
  $("toast").textContent = s;
  timer = setTimeout(() => ($("toast").textContent = ""), 3000);
}
function popup(title, content) {
  stop();
  $("title").textContent = title;
  html("body", content);
  $("modal").showModal();
}
$("modal").onclose = () => {
  cleanup?.();
  cleanup = null;
};
$("close").onclick = () => $("modal").close();
$("modal").onclick = (e) => {
  if (
    e.target === $("modal") &&
    e.clientX < $("modal").getBoundingClientRect().left
  )
    $("modal").close();
};
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
let comparing = false;
function routeMode(enabled) {
  comparing = enabled;
  $("comparison").hidden = !enabled;
  $("normal").hidden = enabled;
  $("work").classList.toggle("on", !enabled);
  $("duo").classList.toggle("on", enabled);
}
const routes = routeDemo({
  open: popup,
  photo: (apply) => {
    popup("Locate the foam box", "");
    cleanup = camera(
      $("body"),
      (...args) => {
        $("modal").close();
        apply(...args);
      },
      true,
    );
  },
  play: () => {
    seek(0);
    preview();
  },
  show: (result, other, index, label) => {
    stop();
    clearTimeout(timer);
    $("toast").textContent = "";
    r = result;
    original = other;
    revision++;
    r.plan.compare = true;
    $("model").textContent = "A → B · iisy 11 reference";
    $("hint").textContent = "Simulation only  ·  Drag to orbit";
    $("legend").textContent = other
      ? "Red · Route 1     /     Mint · " + label
      : label + " · Simulation";
    $("strip").replaceChildren();
    for (let i = 0; i < r.frames.length; i++) {
      const f = r.frames[i];
      if (!f.blocked) continue;
      const span = document.createElement("div");
      span.style.left = (100 * (r.frames[i - 1]?.time || 0)) / r.total + "%";
      span.style.width =
        Math.max(
          0.3,
          (100 * (f.time - (r.frames[i - 1]?.time || 0))) / r.total,
        ) + "%";
      $("strip").append(span);
    }
    $("seek").max = r.plan.trace
      ? Math.ceil(r.total * 1000)
      : r.frames.length - 1;
    scene?.draw(r, other);
    seek(r.frames[index].time);
  },
});
function enterDemo() {
  routeMode(true);
  routes.draw();
  scene?.home();
}
$("duo").onclick = enterDemo;
$("work").onclick = () => {
  if (comparing) {
    routeMode(false);
    load(0);
  }
  scene?.home();
};
$("top").onclick = () => scene?.top();
$("home").onclick = () => scene?.home();
$("help").onclick = () =>
  popup(
    "How Preflight works",
    `
<p>Drag the hand or take a camera snapshot. Each edit discards the previous approval. Red sections on the timeline are frames that violate a rule. Scrub to inspect them.</p>
<h3>Review, reroute, replay</h3><p>Try a raised path or stagger two arms. Every candidate goes through the same checks. Approval only plays a simulated preview. Nothing connects to a controller.</p>
<h3>Route demo</h3><p>Preview the direct route. Add a foam box between runs or use the camera to locate a single pink tag. The comparison flags modelled gaps of 2 cm or less. A missing tag never establishes clearance. Use Load two CSVs for recorded alternatives. All previews stay in simulation.</p><h3>Demonstration rules</h3><p>Check sampled joint positions and rates, approximate link contact with the tabletop and hand, and a fast pass within 20 cm above 0.25 m/s. A second arm adds a 2 cm separation rule. These illustrative thresholds are not safety standards.</p>
<h3>Known limits</h3><p>The iisy 11 R1300 model uses simplified link capsules and a spherical palm proxy. The bottle is a manually placed 25 cm tall capsule. No continuous collision check, self-collision, finger geometry, full-body tracking or certified safeguards. A snapshot is invalid when the scene changes. Never rely on this demo for physical movement.</p>
<h3>Data</h3><p>Frames stay on this device. Saved checks contain coordinates and results, no camera images. On the local server, optional AI paraphrases a failed rule. The geometry engine alone sets the result.</p>`,
  );
function stop() {
  play = false;
  html("play", icon("Play"));
}
function seek(t) {
  time = t;
  const i = closestFrame(r.frames, t);
  scene?.at(i);
  $("seek").value = r.plan.trace ? Math.round(t * 1000) : i;
  $("stamp").textContent = t.toFixed(2) + " / " + r.total.toFixed(2) + " s";
}
function preview() {
  if (time >= r.total - 0.01) seek(0);
  play = true;
  html("play", icon("Pause"));
}
$("play").onclick = () => (play ? stop() : preview());
$("jump").onclick = () => {
  stop();
  seek(r.frames[r.focus].time);
};
$("seek").oninput = (e) => {
  stop();
  seek(
    r.plan.trace
      ? Math.min(r.total, Number(e.target.value) / 1000)
      : r.frames[Number(e.target.value)].time,
  );
};
$("speed").onclick = () => {
  rate = rate === 0.5 ? 1 : rate === 1 ? 0.25 : 0.5;
  $("speed").textContent = rate + "×";
};
let prev = 0;
function tick(t) {
  if (play) {
    seek(Math.min(r.total, time + Math.min(0.08, (t - prev) / 1000) * rate));
    if (time >= r.total) stop();
  }
  prev = t;
  scene?.render();
  requestAnimationFrame(tick);
}
const cm = (n) => (n * 100).toFixed(1);
function evidence(result) {
  const { first, nearest, events, plan } = result;
  if (!first) {
    if (plan.delay)
      return (
        "Arm B waits " +
        plan.delay.toFixed(2) +
        " s. The sampled paths pass the two-arm check."
      );
    if (plan.lift)
      return "The raised path passes the sampled checks. Review the new clearance before previewing.";
    return "No violation found in this simulation. Recheck if the setup changes.";
  }
  if (first.type === "hand") {
    const ev = events.hand;
    if (nearest.hand <= 0)
      return (
        "The model overlaps the hand at " +
        result.frames[ev.i].time.toFixed(2) +
        " s. Keep the plan on hold."
      );
    return (
      first.text +
      " At " +
      result.frames[first.i].time.toFixed(2) +
      " s it breaks the demo proximity rule."
    );
  }
  return first.text;
}
function review() {
  const { plan, frames, issues, nearest, first, events, ok } = r;
  $("model").textContent = plan.dual ? "Two LBR iisy arms" : "KUKA LBR iisy 11";
  $("source").textContent = plan.trace
    ? recorded.name + " · " + source
    : source;
  if (still) {
    const img = new Image();
    img.src = still;
    img.alt = "Captured input";
    $("source").append(img);
  }
  $("hint").textContent = plan.bottle
    ? "Drag the bottle to recheck  ·  Scroll to zoom"
    : plan.hand
      ? "Drag the hand to recheck  ·  Scroll to zoom"
      : "Drag to orbit  ·  Scroll to zoom";
  $("save").innerHTML = plan.trace
    ? icon("Download") + "Export review"
    : icon("Bookmark") + "Save check";
  if (plan.trace) return traceReview();
  const reason = ok
    ? "Checks passed"
    : {
        hand: "Hand at risk",
        bottle: "Bottle in path",
        joint: "Joint limit",
        arms: "Path conflict",
        table: "Table strike",
      }[first.type];
  html(
    "verdict",
    '<h2 class="' +
      (ok ? "good" : "bad") +
      '">' +
      icon(ok ? "ShieldCheck" : "TriangleAlert") +
      reason +
      "</h2><p>" +
      evidence(r) +
      "</p>",
  );
  const focus =
    first?.type === "table"
      ? "table"
      : plan.dual
        ? "arms"
        : plan.bottle
          ? "bottle"
          : plan.hand
            ? "hand"
            : "table";
  const metric = (title, val, unit) =>
    "<div><span>" +
    title +
    "</span><strong>" +
    val +
    " <i>" +
    unit +
    "</i></strong></div>";
  html(
    "metrics",
    metric(
      { hand: "Hand", bottle: "Bottle", arms: "Arm", table: "Table" }[focus] +
        (nearest[focus] < 0 ? " overlap" : " clearance"),
      cm(Math.abs(nearest[focus])),
      "cm",
    ) +
      metric(
        focus === "hand" ? "Speed at closest" : "Peak link speed",
        (focus === "hand" ? events.hand.speed : r.maxSpeed).toFixed(2),
        "m/s",
      ),
  );
  const checks = [
    ["table", "Table clearance"],
    ["joint", "Joint limits"],
    ["hand", "Hand proximity"],
    ...(plan.bottle ? [["bottle", "Bottle clearance"]] : []),
    ...(plan.dual ? [["arms", "Arm separation"]] : []),
  ];
  html(
    "checks",
    checks
      .map(
        ([k, name]) =>
          '<div class="panelrow">' +
          name +
          (k === "hand" && !plan.hand
            ? "<span>No input</span>"
            : issues[k]
              ? '<span class="bad">' + icon("CircleX") + "Blocked</span>"
              : '<span class="good">' + icon("CircleCheck") + "Pass</span>") +
          "</div>",
      )
      .join(""),
  );
  const button = (id, title, ico, cl = "primary") =>
    '<button class="' +
    cl +
    '" id="' +
    id +
    '">' +
    icon(ico) +
    title +
    "</button>";
  html(
    "action",
    ok
      ? button("approve", "Approve simulation", "Check") +
          (original
            ? button("back", "Compare original", "RotateCcw", "sub")
            : "")
      : button(
          "route",
          issues.joint
            ? "Check for alternatives"
            : plan.dual
              ? "Test timing offset"
              : "Find alternate path",
          "Route",
        ),
  );
  if (original) {
    const before = original.nearest[focus];
    $("action").insertAdjacentHTML(
      "beforeend",
      '<p class="note">Signed gap &nbsp; ' +
        cm(before) +
        " cm &nbsp; → &nbsp; " +
        cm(nearest[focus]) +
        " cm</p>",
    );
    $("back").onclick = () => evaluate(state);
  }
  if (ok)
    $("approve").onclick = () => {
      save("Approved preview");
      seek(0);
      preview();
      toast("Preview approved · simulation only");
    };
  else
    $("route").onclick = () => {
      const n = replan(r);
      if (!n) {
        stop();
        html(
          "action",
          '<p class="bad">No passing path found. ' +
            (issues.joint
              ? "Correct the joint target."
              : "Move the marker or change the input.") +
            "</p>",
        );
        return;
      }
      original = r;
      r = n;
      draw();
      toast("Candidate rechecked · review before approval");
    };
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  html(
    "reason",
    ok || !local || !!plan.bottle
      ? ""
      : button("ai", "Explain with local AI", "Sparkles", "sub") +
          '<p id="aiText"></p>',
  );
  if (!ok && local && !plan.bottle)
    $("ai").onclick = async () => {
      const node = $("aiText"),
        version = revision;
      node.scrollIntoView({ block: "nearest" });
      node.textContent = "Asking Llama 3.2 on this device…";
      node.scrollIntoView({ block: "nearest" });
      try {
        const res = await fetch("/reason?risk=" + first.type, {
          method: "POST",
          signal: AbortSignal.timeout(36500),
        });
        if (!res.ok) throw Error();
        const t = await res.text();
        if (version === revision) node.textContent = "Llama 3.2 · " + t;
      } catch {
        node.textContent =
          "Rule explanation · " + first.text + " Local AI unavailable.";
      }
      if (version === revision) node.scrollIntoView({ block: "nearest" });
    };
  const legend = (c, t) =>
    '<span><b style="background:' + c + '"></b>' + t + "</span>";
  html(
    "legend",
    (original && !plan.dual ? legend("var(--red)", "Original") : "") +
      legend(
        ok ? "var(--mint)" : "var(--red)",
        plan.dual ? "Arm A" : original ? "Rechecked" : "Planned path",
      ) +
      (plan.dual ? legend("var(--blue)", "Arm B") : ""),
  );
  let start = -1,
    strip = "";
  for (let i = 0; i <= frames.length; i++) {
    if (frames[i]?.blocked) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      strip +=
        '<div style="left:' +
        (100 * start) / frames.length +
        "%;width:" +
        (100 * (i - start)) / frames.length +
        '%"></div>';
      start = -1;
    }
  }
  html("strip", strip);
  $("seek").max = frames.length - 1;
}
function traceReview() {
  const { plan, frames, total, issues, events, nearest } = r;
  const kind = plan.hand ? "hand" : "bottle";
  const risk =
    issues[kind] || issues.table || issues.joint || issues.rate || issues.gap;
  r.focus = risk?.i ?? events[kind].i;
  $("model").textContent = "iisy 11 · Reference replay";
  const fmt = (t) => t.toFixed(3) + " s";
  const description = risk
    ? risk.text +
      (risk.type === "bottle" ? "" : " (" + fmt(frames[risk.i].time) + ")")
    : "No flags at the captured poses. Motion between samples remains unknown.";
  html(
    "verdict",
    '<h2 class="' +
      (risk ? "bad" : "") +
      '">' +
      icon("TriangleAlert") +
      (risk ? "Review flagged" : "Review only") +
      "</h2><p>" +
      description +
      "</p>",
  );
  html(
    "metrics",
    "<div><span>" +
      (plan.hand ? "Hand" : "Bottle") +
      (nearest[kind] < 0 ? " overlap" : " clearance") +
      "</span><strong>" +
      cm(Math.abs(nearest[kind])) +
      " <i>cm</i></strong></div><div><span>Recorded poses</span><strong>" +
      frames.length +
      "</strong></div>",
  );
  const types = [
    ["joint", "Joint positions"],
    ["table", "Table plane"],
    [kind, plan.hand ? "Hand proximity" : "Bottle contact"],
    ["rate", "Rate estimate"],
    ["gap", "Gaps over 100 ms"],
  ];
  html(
    "checks",
    types
      .map(
        ([k, label]) =>
          '<div class="panelrow">' +
          label +
          (issues[k]
            ? '<button class="link bad" data-jump="' +
              issues[k].i +
              '">' +
              fmt(frames[issues[k].i].time) +
              " ↗</button>"
            : "<span>No flag</span>") +
          "</div>",
      )
      .join(""),
  );
  document.querySelectorAll("[data-jump]").forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        seek(frames[+b.dataset.jump].time);
      }),
  );
  html(
    "action",
    '<button class="primary" id="replayRun">' +
      icon("Play") +
      'Replay capture</button><p class="note">Review only · ' +
      fmt(total) +
      " · Tool and cell unverified. Use Camera to check another point.</p>",
  );
  $("replayRun").onclick = () => {
    seek(0);
    preview();
  };
  html("reason", "");
  html("legend", "Recorded samples · " + (risk ? "Flags in red" : "No flags"));
  html(
    "strip",
    frames
      .map((f, i) =>
        f.blocked
          ? '<div style="left:' +
            (100 * (frames[i - 1]?.time || 0)) / total +
            "%;width:" +
            Math.max(
              0.3,
              (100 * (f.time - (frames[i - 1]?.time || 0))) / total,
            ) +
            '%"></div>'
          : "",
      )
      .join(""),
  );
  $("seek").max = Math.ceil(total * 1000);
}
function draw() {
  routeMode(false);
  clearTimeout(timer);
  $("toast").textContent = "";
  revision++;
  stop();
  review();
  scene?.draw(r, original);
  seek(r.frames[r.focus].time);
}
function evaluate(p) {
  state = { ...baseline, ...p };
  original = null;
  r = check(state);
  draw();
}
function controls() {
  const marker = state.hand || state.bottle;
  const sliders = [
    ...(state.trace
      ? []
      : [["duration", "Duration", 1, 6, 0.1, state.duration, "s"]]),
    ...(marker
      ? [
          ["x", "Depth", 24, 100, 0.1, marker[0] * 100, "cm"],
          ["y", "Lateral", -61, 61, 0.1, marker[1] * 100, "cm"],
        ]
      : []),
  ];
  const open = $("options").querySelector("details")?.open;
  html(
    "options",
    "<details " +
      (open ? "open" : "") +
      "><summary>Adjust inputs</summary>" +
      sliders
        .map(
          ([id, name, min, max, step, v, u]) =>
            `<label>${name}<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><output>${Number(v).toFixed(1)} ${u}</output></label>`,
        )
        .join("") +
      "<p>Demo rule · flag contact or under 20 cm above 0.25 m/s. Sampled geometry only.</p></details>",
  );
  for (const [id, , , , , , u] of sliders)
    $(id).oninput = (e) => {
      const v = +e.target.value;
      e.target.nextElementSibling.textContent = v.toFixed(1) + " " + u;
      if (id === "duration") state.duration = v;
      else {
        marker[id === "x" ? 0 : 1] = v / 100;
        source = "Manual marker";
        still = null;
      }
      evaluate(state);
    };
}
let recorded = null;
const runIndex = examples.length;
function load(i) {
  if (i === runIndex && recorded) {
    source = "Demo hand";
    still = null;
    $("plan").value = runIndex;
    evaluate({ trace: recorded.trace, hand: [0.64, 0, 0.06] });
    controls();
    return;
  }
  source = i === 0 ? "Manual hand · demo rule" : "Simulation preset";
  still = null;
  $("plan").value = i;
  evaluate(structuredClone(examples[i][1]));
  controls();
}
$("runs").onclick = () => {
  popup("iiQWorks.Sim review", "");
  cleanup = runDialog($("body"), (trace, name) => {
    recorded = { trace, name };
    if (!$("plan").options[runIndex])
      $("plan").add(new Option("iiQWorks.Sim replay", runIndex));
    $("modal").close();
    load(runIndex);
    scene?.home();
  });
};
examples.forEach(([title], i) => $("plan").add(new Option(title, i)));
$("plan").onchange = () => load(+$("plan").value);
$("reset").onclick = () => {
  load(+$("plan").value);
  scene?.home();
};
$("cam").onclick = () => {
  if (comparing) return routes.capture();
  popup("Camera input", "");
  cleanup = camera($("body"), (p, mode, snap, bottle) => {
    $("modal").close();
    source = mode;
    still = snap;
    if (!state.trace) $("plan").value = bottle ? "5" : "0";
    evaluate({
      trace: state.trace,
      ...(bottle ? { bottle: p.slice(0, 2), hand: null } : { hand: p }),
    });
    controls();
  });
};
function save(kind) {
  const record = {
    date: new Date().toISOString(),
    scenario: examples[+$("plan").value][0],
    source,
    kind,
    plan: r.plan,
    original: original?.plan,
    checks: r.frames.length,
    verdict: r.ok ? "Pass" : "Blocked",
    issues: r.issues,
    gapMetres: r.nearest,
    peakSpeed: r.maxSpeed,
    reason: evidence(r),
  };
  logs.unshift(structuredClone(record));
  logs = logs.slice(0, 100);
  $("count").textContent = logs.length;
  try {
    localStorage.setItem("preflight-1", JSON.stringify(logs));
    return true;
  } catch {
    return false;
  }
}
$("save").onclick = () =>
  r.plan.trace
    ? download("preflight-simulation-review.json", {
        mode: "Recorded simulation only, unverified iisy 11 reference geometry",
        recording: recorded.name,
        source,
        poseCount: r.frames.length,
        durationSeconds: r.total,
        markerMetres: r.plan.hand || r.plan.bottle,
        markerType: r.plan.hand ? "hand" : "bottle",
        issues: Object.values(r.issues).map((x) => ({
          ...x,
          seconds: r.frames[x.i].time,
        })),
        nearestMetres: r.nearest,
        trajectory: r.plan.trace,
      })
    : toast(save("Review") ? "Check saved to Records" : "Saved in memory only");
function download(file, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$("logs").onclick = () => {
  popup(
    "Records",
    '<p>Last 100 saved checks on this device. Images are excluded.</p><div class="bar"><button id="export">' +
      icon("Download") +
      ' Export JSON</button></div><section id="entries"></section>',
  );
  $("export").disabled = !logs.length;
  $("export").onclick = () => download("preflight-records.json", logs);
  if (!logs.length) $("entries").textContent = "No checks saved yet.";
  for (const l of logs) {
    const row = document.createElement("div");
    row.className = "panelrow";
    const text = document.createElement("span");
    text.textContent =
      new Date(l.date).toLocaleTimeString() +
      " · " +
      l.scenario +
      " · " +
      l.verdict +
      " · " +
      l.kind;
    const btn = document.createElement("button");
    btn.textContent = "Replay";
    btn.onclick = () => {
      const i = examples.findIndex(([name]) => name === l.scenario);
      if (i < 0) return;
      $("modal").close();
      $("plan").value = i;
      source = "Saved snapshot";
      still = null;
      state = structuredClone(l.original || l.plan);
      original = l.original ? check(l.original) : null;
      r = check(structuredClone(l.plan));
      draw();
      controls();
    };
    row.append(text, btn);
    $("entries").append(row);
  }
};
$("tests").onclick = () => {
  const results = benchmark(),
    caught = results.filter(
      (x) => x.expected !== "clear" && x.actual !== "clear",
    ).length,
    fp = results.filter(
      (x) => x.expected === "clear" && x.actual !== "clear",
    ).length;
  popup(
    "Test suite · " + results.filter((x) => x.match).length + "/10 matched",
    `<p>${caught}/5 planted faults caught · ${5 - caught} missed · ${fp} false alarms</p><p class="note">Synthetic regression cases. Select a row to inspect the simulation. This does not establish real-world accuracy.</p><table><thead><tr><th>Plan</th><th>Expected</th><th>Observed</th></tr></thead><tbody>${results.map(({ name, expected, actual, match }, i) => `<tr><td><button class="link" data-case="${i}">${name}</button></td><td>${expected}</td><td class="${match ? "good" : "bad"}">${actual}</td></tr>`).join("")}</tbody></table><div class="bar"><button id="report">Export results</button></div>`,
  );
  $("report").onclick = () => download("preflight-tests.json", results);
  document.querySelectorAll("[data-case]").forEach(
    (el) =>
      (el.onclick = () => {
        const [name, p] = cases[+el.dataset.case];
        $("modal").close();
        still = null;
        source = "Test · " + name;
        $("plan").value = p.dual
          ? 1
          : p.fault === "table"
            ? 2
            : p.fault === "joint"
              ? 3
              : p.hand
                ? 0
                : 4;
        evaluate({ hand: null, ...structuredClone(p) });
        controls();
      }),
  );
};
try {
  scene = createScene(
    $("viewport"),
    (p) => {
      still = null;
      source = state.bottle
        ? "Dragged bottle · manual"
        : "Dragged hand · manual";
      evaluate(
        state.bottle
          ? { ...state, bottle: p.slice(0, 2) }
          : { ...state, hand: p },
      );
    },
    controls,
  );
} catch (e) {
  console.error(e);
  $("viewport").textContent =
    "3D view requires WebGL 2. Try Chrome with hardware acceleration.";
}
load(0);
if (location.hash === "#routes") enterDemo();
window.addEventListener("hashchange", () => {
  if (location.hash === "#routes") enterDemo();
});
requestAnimationFrame(tick);
