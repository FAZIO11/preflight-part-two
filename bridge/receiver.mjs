import { networkInterfaces, tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:https";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { maxBytes, parseTrace } from "../src/trace.js";

const hosts = () =>
  Object.values(networkInterfaces())
    .flat()
    .filter(
      (i) =>
        i.family === "IPv4" &&
        !i.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address),
    )
    .map((i) => i.address);
const secret = () => randomBytes(24).toString("hex");
export function windowsZip(pair) {
  const files = [
    "bridge/record.py",
    "bridge/Record.cmd",
    "bridge/Test transfer.cmd",
    "bridge/README.txt",
    "tests/kuka_main_run.csv",
  ];
  if (pair) files.push(pair);
  return execFileSync("/usr/bin/zip", ["-qj", "-", ...files]);
}
export function bridgeHandler(available = hosts) {
  let current;
  function stop() {
    if (!current) return;
    clearTimeout(current.timer);
    current.server.close();
    current.server.closeAllConnections();
    current = null;
  }
  async function start(host) {
    if (!available().includes(host))
      throw Error("Select a private address on this Mac.");
    if (current)
      throw Error("Close the previous session first, or wait for expiry.");
    const dir = mkdtempSync(join(tmpdir(), "preflight-"));
    try {
      const key = join(dir, "key.pem"),
        crt = join(dir, "crt.pem"),
        pair = join(dir, "pair.json");
      writeFileSync(
        join(dir, "cert.cnf"),
        "[req]\ndistinguished_name=dn\nprompt=no\nx509_extensions=ext\n[dn]\nCN=Preflight\n[ext]\nsubjectAltName=IP:" +
          host +
          "\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,digitalSignature,keyEncipherment,keyCertSign\nextendedKeyUsage=serverAuth\nsubjectKeyIdentifier=hash\n",
      );
      execFileSync(
        "openssl",
        [
          "req",
          "-new",
          "-newkey",
          "rsa:2048",
          "-nodes",
          "-x509",
          "-days",
          "1",
          "-config",
          join(dir, "cert.cnf"),
          "-keyout",
          key,
          "-out",
          crt,
        ],
        { stdio: "ignore", timeout: 10000 },
      );
      const certificate = readFileSync(crt, "utf8");
      const id = secret(),
        token = secret();
      const session = { id };
      const server = createServer(
        {
          cert: certificate,
          key: readFileSync(key),
          minVersion: "TLSv1.2",
          requestTimeout: 15000,
          headersTimeout: 10000,
        },
        async (req, res) => {
          const reply = (n) => {
            res.writeHead(n, { Connection: "close" });
            res.end();
          };
          if (
            req.method !== "POST" ||
            req.url !== "/capture" ||
            req.headers.authorization !== "Bearer " + token
          )
            return reply(403);
          if (
            req.headers["content-type"] !== "text/csv" ||
            !(Number(req.headers["content-length"]) <= maxBytes)
          )
            return reply(413);
          let csv = "";
          try {
            req.setEncoding("utf8");
            for await (const chunk of req) {
              csv += chunk;
              if (csv.length > maxBytes) return reply(413);
            }
            parseTrace(csv);
          } catch {
            return reply(400);
          }
          if (current !== session || session.csv) return reply(409);
          session.csv = csv;
          session.sample = req.headers["x-sample"] === "1";
          reply(201);
          server.close();
        },
      );
      session.server = server;
      server.maxConnections = 4;
      server.setTimeout(15000);
      current = session;
      try {
        await new Promise((resolve, reject) =>
          server.once("error", reject).listen(0, host, resolve),
        );
        writeFileSync(
          pair,
          JSON.stringify({
            host,
            port: server.address().port,
            certificate,
            token,
          }),
          { mode: 0o600 },
        );
        const kit = windowsZip(pair).toString("base64");
        session.timer = setTimeout(stop, 600000);
        return { id, kit };
      } catch (e) {
        stop();
        throw e;
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return async function rpc({ op, id, host }) {
    if (op === "hosts") return { hosts: available() };
    if (op === "start") {
      try {
        return await start(host);
      } catch {
        return {
          error:
            "Cannot start receiver. Check Wi-Fi and close any other session, or use Open CSV.",
        };
      }
    }
    if (!current || id !== current.id)
      return { error: "Session closed. Reopen KUKA run to try again." };
    if (op === "end") {
      stop();
      return {};
    }
    if (op === "poll")
      return current.csv ? { csv: current.csv, sample: current.sample } : {};
    return { error: "Unknown request." };
  };
}
