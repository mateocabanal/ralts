import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { basePath } from "./compiler/config.js";

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".ico": "image/x-icon", ".avif": "image/avif", ".woff2": "font/woff2",
  ".wasm": "application/wasm", ".txt": "text/plain", ".mp4": "video/mp4", ".pdf": "application/pdf",
};

// A fresh process picks up edited config modules, loaders and their imports.
function compile(root: string) {
  const cli = fileURLToPath(new URL("./cli.js", import.meta.url));
  return new Promise<boolean>((resolve, reject) => {
    const child = spawn(process.execPath, [cli, "build", root], { stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", code => resolve(code === 0));
  });
}

async function prefix(output: string) {
  const report = JSON.parse(await readFile(join(output, "ralts.json"), "utf8"));
  if (report.format !== "ralts-static-v1") throw Error("Unknown output format.");
  return basePath(report.base ?? "/");
}

export async function serve(root: string, port: number, dev: boolean) {
  if (dev && !await compile(root)) throw Error("Initial build failed.");
  const output = join(root, "_site");
  let base = await prefix(output).catch(() => {
    throw Error("No valid _site/ralts.json. Run ralts build first.");
  });
  const listeners = new Set<ServerResponse>();
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET" && req.method !== "HEAD") return res.writeHead(405).end();
    try {
      const url = new URL(req.url!, "http://localhost");
      const path = decodeURIComponent(url.pathname);
      if (dev && path === "/.ralts-reload") {
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.write(": connected\n\n");
        listeners.add(res);
        res.on("close", () => listeners.delete(res));
        return;
      }
      if (base !== "/" && (path === "/" || path === base.slice(0, -1))) {
        return res.writeHead(302, { Location: base + url.search }).end();
      }
      if (!path.startsWith(base)) return res.writeHead(404).end("Not found");
      const rel = path.slice(base.length);
      if (rel.includes("\\") || rel.split("/").includes("..")) return res.writeHead(404).end();
      const dir = await realpath(output);
      const file = await realpath(join(dir, rel, path.endsWith("/") ? "index.html" : ""));
      if (!file.startsWith(dir + sep)) return res.writeHead(404).end();
      const ext = extname(file).toLowerCase();
      if (!path.endsWith("/") && (await stat(file)).isDirectory()) {
        // Directory routes need a trailing slash for relative links to resolve.
        await realpath(join(file, "index.html"));
        return res.writeHead(302, { Location: url.pathname + "/" + url.search }).end();
      }
      const data = await readFile(file);
      res.setHeader("Content-Type", types[ext] ?? "application/octet-stream");
      if (dev && ext === ".html") {
        const reload = '<script>new EventSource("/.ralts-reload").onmessage=()=>location.reload()</script>';
        res.end(data.toString().replace("</body>", reload + "</body>"));
      } else res.end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Missing server address.");
  const origin = "http://127.0.0.1:" + address.port;
  console.log((dev ? "Watching " : "Preview ") + origin + base);
  if (!dev) return;

  let running = false;
  let pending = false;
  let timer: NodeJS.Timeout;
  async function rebuild() {
    if (running) { pending = true; return; }
    running = true;
    try {
      if (await compile(root)) {
        const next = await prefix(output);
        if (base !== next) console.log("Watching " + origin + next);
        base = next;
        for (const res of listeners) res.write("data: reload\n\n");
      } else console.error("Build failed. Keeping the last successful site.");
    } catch (error) {
      console.error(error);
    } finally {
      running = false;
      if (pending) { pending = false; void rebuild(); }
    }
  }
  watch(root, { recursive: true }, (_, name) => {
    if (!name || name.split(sep).some(part =>
      part === "node_modules" || part === "_site" || part === ".git" || part.startsWith(".ralts-"))) return;
    clearTimeout(timer);
    timer = setTimeout(rebuild, 100);
  });
}
