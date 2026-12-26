import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { traceMarker } from "./fixture.ts";

export const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".txt": "text/plain",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};
type Download = { path: string; bytes: number; raw: number; trace: boolean; hash: string };
export async function serve(root: string) {
  const requests: Download[] = [];
  const cache = new Map<string, { body: Buffer; info: Download }>();
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url!, "http://localhost").pathname);
    if (pathname === "/favicon.ico") return res.writeHead(204).end();
    const path = pathname.endsWith("/") ? pathname + "index.html" : pathname;
    const type = mime[extname(path)];
    const file = resolve(root, "." + path);
    if (!type || !file.startsWith(join(root, "/"))) return res.writeHead(404).end();
    try {
      if (!cache.has(path)) {
        const data = readFileSync(file);
        const body = gzipSync(data);
        cache.set(path, {
          body,
          info: {
            path,
            raw: data.length,
            bytes: body.length,
            hash: hash(data),
            trace: data.includes(traceMarker),
          },
        });
      }
      const { body, info } = cache.get(path)!;
      requests.push(info);
      res.writeHead(200, {
        "Content-Encoding": "gzip",
        "Content-Length": body.length,
        "Content-Type": type,
        "Cache-Control": type.startsWith("text/html") ? "no-store" : "public,max-age=86400,immutable",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw Error("missing address");
  return {
    url: "http://127.0.0.1:" + address.port,
    requests,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}
export type Site = Awaited<ReturnType<typeof serve>>;
export function transfers(files: Download[]) {
  const sum = (xs: Download[]) => xs.reduce((n, f) => n + f.bytes, 0);
  return {
    bytes: sum(files),
    requests: files.length,
    js: sum(files.filter((f) => f.path.endsWith(".js") || f.path.endsWith(".mjs"))),
    html: sum(files.filter((f) => f.path.endsWith(".html"))),
    trace: files.some((f) => f.trace),
  };
}
