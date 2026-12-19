import { parseTrace, maxBytes } from "./trace.js";
import example from "../tests/kuka_main_run.csv";
export function runDialog(el, load) {
  el.innerHTML = `<p>Check a recording from the Windows simulator. Each pose is replayed on the iisy 11 reference model. Cell, gripper and camera alignment remain unverified.</p>
 <div class="bar"><button id="example">Try 466 saved poses</button><button id="fromFile">Open CSV</button><input id="runfile" type="file" accept=".csv" hidden></div>
 <div id="pairing"></div>
 <p role="status" id="runstatus"></p>
 <p class="note">Use a single simulator run in seconds and degrees. A recording can miss part of a program. Review only. No controller connection.</p>`;
  const $ = (id) => el.querySelector("#" + id);
  let closed = false,
    session,
    timer;
  const note = (s) => {
    if (!closed) $("runstatus").textContent = s;
  };
  const apply = (text, name) => {
    if (closed) return;
    try {
      const trace = parseTrace(text);
      load(trace, name);
    } catch (e) {
      note(e.message);
    }
  };
  $("example").onclick = () => apply(example, "Saved sample");
  $("fromFile").onclick = () => $("runfile").click();
  $("runfile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > maxBytes) return note("Choose a CSV under 2 MB.");
    try {
      apply(await file.text(), "Imported CSV");
    } catch {
      note("Could not open this CSV.");
    }
  };
  const rpc = async (op, data = {}) => {
    const res = await fetch("/bridge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, ...data }),
      cache: "no-store",
      keepalive: op === "end",
    });
    if (!res.ok) throw Error("Receiver unavailable. Use Open CSV instead.");
    return res.json();
  };
  function end() {
    clearInterval(timer);
    if (session) rpc("end", { id: session }).catch(() => {});
    if (!closed && $("receive")) {
      $("receive").disabled = false;
      $("kit").hidden = true;
      $("host").disabled = false;
    }
    session = null;
  }
  async function setup() {
    if (!["127.0.0.1", "localhost"].includes(location.hostname)) return;
    const { hosts } = await rpc("hosts");
    if (closed) return;
    if (!hosts.length) {
      note("No private Wi-Fi address found. Use Open CSV.");
      return;
    }
    $("pairing").innerHTML =
      `<h3>Receive from Windows</h3><p>Choose the Mac’s private Wi-Fi address. Start a one-use receiver for 10 minutes. Share the paired ZIP privately with your teammate.</p>
    <div class="bar"><select id="host" aria-label="Local address"></select><button id="receive">Start receiver</button><button id="kit" hidden>Download paired ZIP</button></div>`;
    hosts.forEach((h) => $("host").add(new Option(h, h)));
    $("receive").onclick = async () => {
      $("receive").disabled = true;
      try {
        const data = await rpc("start", { host: $("host").value });
        if (data.error) throw Error(data.error);
        session = data.id;
        if (closed) {
          end();
          return;
        }
        $("host").disabled = true;
        $("kit").hidden = false;
        $("kit").onclick = () => {
          const link = document.createElement("a");
          link.href = URL.createObjectURL(
            new Blob(
              [Uint8Array.from(atob(data.kit), (c) => c.charCodeAt(0))],
              { type: "application/zip" },
            ),
          );
          link.download = "Preflight-Windows.zip";
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 5000);
        };
        note(
          "Waiting for one run. Extract on Windows and open Record.cmd. Close this dialog to cancel.",
        );
        let pending = false;
        timer = setInterval(async () => {
          if (pending || closed) return;
          pending = true;
          try {
            const result = await rpc("poll", { id: session });
            if (result.csv) {
              end();
              apply(
                result.csv,
                result.sample
                  ? "Transfer test · saved sample"
                  : "Windows transfer",
              );
            } else if (result.error) {
              end();
              note(result.error);
            }
          } catch (e) {
            end();
            note(e.message);
          } finally {
            pending = false;
          }
        }, 1200);
      } catch (e) {
        note(e.message);
        $("receive").disabled = false;
      }
    };
  }
  setup().catch(() => {});
  window.addEventListener("pagehide", end);
  return () => {
    window.removeEventListener("pagehide", end);
    closed = true;
    end();
  };
}
