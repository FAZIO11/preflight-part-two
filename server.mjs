import { bridgeHandler } from "./bridge/receiver.mjs";
const bridge = bridgeHandler(
  process.env.PREFLIGHT_LOOPBACK_TEST === "1" ? () => ["127.0.0.1"] : undefined,
);
import "./build.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const port = Number(process.env.PORT || 4173);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".wasm": "application/wasm",
};
const reasons = {
  hand: "A person’s hand is too close to the moving gripper.",
  table: "Part of the arm goes through the table.",
  joint: "The plan goes beyond the allowed range or speed of a joint.",
  arms: "Two arms pass too close to one another at the same time.",
};
createServer(async (req, res) => {
  const fail = (n) => {
    res.writeHead(n);
    res.end();
  };
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host))
    return fail(403);
  const path = req.url.split("?")[0];
  if (path === "/bridge" && req.method === "POST") {
    if (
      req.headers.origin !== "http://" + req.headers.host ||
      req.headers["content-type"] !== "application/json"
    )
      return fail(403);
    if (!(Number(req.headers["content-length"]) < 1024)) return fail(413);
    try {
      let body = "";
      for await (const c of req) body += c;
      const data = await bridge(JSON.parse(body));
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    } catch {
      fail(400);
    }
    return;
  }
  if (path === "/reason" && req.method === "POST") {
    if (req.headers.origin !== "http://" + req.headers.host) return fail(403);
    try {
      const risk =
        reasons[new URL(req.url, "http://localhost").searchParams.get("risk")];
      if (typeof risk !== "string") return fail(400);
      const response = await fetch("http://127.0.0.1:11434/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
          model: "llama3.2",
          keep_alive: "45m",
          stream: false,
          options: { num_ctx: 1024, temperature: 0, num_predict: 60 },
          prompt:
            "Restate this failed simulated robot check as one short plain English warning to an operator. Give only the reason, no new details, measurements or advice. Never authorise motion. Fact: " +
            risk,
        }),
      });
      const { response: text } = await response.json();
      if (
        !text ||
        text.length > 245 ||
        /\d|\bsafe\b|approve|start|execute|proceed|resume/i.test(text)
      )
        return fail(502);
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(text.trim());
    } catch {
      return fail(503);
    }
    return;
  }
  const file = path === "/" ? "/index.html" : path;
  if (
    req.method !== "GET" ||
    !/^\/(index\.html|tracker\.js|hand\.task|wasm\/vision_wasm_(module_)?internal\.(js|wasm))$/.test(
      file,
    )
  )
    return fail(404);
  try {
    let blob = await readFile("dist" + file);
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Frame-Options": "DENY",
      "Content-Length": blob.length,
    });
    res.end(blob);
  } catch {
    fail(404);
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Preflight running at http://127.0.0.1:" + port),
);
