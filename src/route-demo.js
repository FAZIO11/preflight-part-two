import { compare, defaultBox, demoRoutes } from "./compare.js";
import { parseTrace, maxBytes } from "./trace.js";
const $ = (id) => document.getElementById(id);
const gap = (x) => (x * 100).toFixed(1) + " cm";
export function routeDemo({ show, play, open, photo }) {
  let routes = demoRoutes,
    names = ["Direct", "Raised"],
    box = null,
    source = "",
    snapshot = null;
  const dims = ["depthCm", "widthCm", "heightCm"].map($);
  function size() {
    const s = dims.map((el) => Number(el.value));
    dims.forEach((el, i) => (el.nextElementSibling.textContent = s[i] + " cm"));
    $("sizeTitle").textContent = "Box size · " + s.join(" × ") + " cm";
    return s.map((x) => x / 100);
  }
  function place(p, origin, image) {
    box = p ? { center: p.slice(0, 2), size: size() } : null;
    source = origin;
    snapshot = image;
    draw();
  }
  function draw() {
    const { results, selected, held } = compare(routes, box);
    const idx = selected < 0 ? 0 : selected,
      chosen = results[idx];
    const demo = routes === demoRoutes;
    const label = demo ? names[idx] + " route" : "Route " + (idx + 1);
    const title = $("pickRoute");
    title.textContent =
      selected < 0
        ? "Hold for review"
        : !box
          ? "Baseline preview"
          : demo
            ? label + " suggested"
            : "Review " + label.toLowerCase();
    title.className = selected < 0 ? "bad" : box ? "good" : "";
    $("whyRoute").textContent = held
      ? "Timing flags make this comparison uncertain. Check both recordings."
      : selected < 0
        ? "Neither route passes the sampled checks. Inspect the flagged poses."
        : !box
          ? "Preview the baseline from A to B. Then add the box between runs."
          : selected === 0
            ? "The first route passes the sampled checks with this box position."
            : results[0].issues.box
              ? "The first route comes too close to the box. The alternate reaches the same endpoint."
              : "The first route has a flag. The second passes these sampled checks.";
    const stats = $("pairStats");
    stats.replaceChildren();
    results.forEach((result, i) => {
      const row = document.createElement("button");
      row.className = "choice" + (i === idx ? " seen" : "");
      const head = document.createElement("strong");
      head.textContent = i + 1 + "   " + (demo ? names[i] : "Route " + (i + 1));
      const desc = document.createElement("span");
      const risk = result.issues.box || result.first;
      const riskType = {
        box: "Box conflict",
        table: "Table",
        joint: "Joint limit",
        rate: "Rate flag",
        gap: "Timing gap",
      };
      desc.textContent = risk
        ? riskType[risk.type] +
          " · " +
          result.frames[risk.i].time.toFixed(2) +
          " s"
        : box
          ? gap(result.nearest.box) + " gap"
          : result.total.toFixed(2) + " s";
      desc.className = risk ? "bad" : box ? "good" : "";
      row.append(head, desc);
      row.onclick = () => {
        for (const b of stats.children) b.classList.toggle("seen", b === row);
        show(
          result,
          null,
          risk?.i ?? result.focus,
          demo ? names[i] : "Route " + (i + 1),
        );
      };
      stats.append(row);
    });
    const preview = $("previewRoute");
    preview.disabled = selected < 0;
    preview.textContent =
      selected < 0
        ? "No preview selected"
        : "Preview " + label.toLowerCase() + " · A → B";
    const renderChoice = () => {
      for (const [i, b] of Array.from(stats.children).entries())
        b.classList.toggle("seen", i === idx);
      show(
        chosen,
        idx === 1 ? results[0] : null,
        box ? chosen.focus : 0,
        label,
      );
    };
    preview.onclick = () => {
      if (selected >= 0) {
        renderChoice();
        play();
      }
    };
    $("routeNames").textContent = demo
      ? "Rehearsal · two synthetic paths"
      : "Imported · 1. " + names[0] + "   2. " + names[1];
    $("boxSource").textContent = box ? source : "No obstacle modelled";
    if (snapshot) {
      const img = new Image();
      img.src = snapshot;
      img.alt = "Box position at capture";
      $("boxSource").append(img);
    }
    $("emptyBox").disabled = !box;
    renderChoice();
  }
  function capture() {
    photo((p, name, img) => place(p, name, img));
  }
  $("pictureBox").onclick = capture;
  $("exampleBox").onclick = () =>
    place(defaultBox.center, "Sample box · centre of path");
  $("emptyBox").onclick = () => place(null);
  for (const el of dims)
    el.oninput = () => {
      const dimensions = size();
      if (box) {
        box.size = dimensions;
        draw();
      }
    };
  $("resetDemo").onclick = () => {
    routes = demoRoutes;
    names = ["Direct", "Raised"];
    dims.forEach((el, i) => (el.value = Math.round(defaultBox.size[i] * 100)));
    size();
    place(null);
  };
  $("selectRuns").onclick = () => {
    open(
      "Compare two recordings",
      `<p>Choose two iiQWorks.Sim CSVs for the same A and B. Direct first, alternate second. Files stay in this tab.</p>
   <label class="runfile">1 · Direct route<input type="file" id="routeOne" accept=".csv"></label>
   <label class="runfile">2 · Alternate route<input type="file" id="routeTwo" accept=".csv"></label>
   <p class="note">Requires matching start and end poses within 1° per joint and 1 cm at the modelled tip. Review uses iisy 11 geometry. No controller connection.</p>
   <p id="routeError" class="bad" role="alert"></p><button class="primary" id="loadPair">Load both routes</button>`,
    );
    const submit = $("loadPair");
    submit.onclick = async () => {
      const files = [$("routeOne"), $("routeTwo")].map((el) => el.files[0]);
      submit.disabled = true;
      try {
        if (files.some((f) => !f || f.size > maxBytes))
          throw Error("Choose both files, each under 2 MB.");
        const pair = await Promise.all(
          files.map(async (f) => ({ trace: parseTrace(await f.text()) })),
        );
        if (JSON.stringify(pair[0]) === JSON.stringify(pair[1]))
          throw Error(
            "These runs are identical. Choose a different alternate.",
          );
        compare(pair, null);
        if (!$("modal").open || $("loadPair") !== submit) return;
        routes = pair;
        names = files.map((f) => f.name);
        $("modal").close();
        place(null);
      } catch (e) {
        if ($("loadPair") === submit) $("routeError").textContent = e.message;
      } finally {
        submit.disabled = false;
      }
    };
  };
  size();
  return { draw, capture };
}
