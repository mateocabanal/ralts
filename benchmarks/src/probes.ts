import { buildSync } from "esbuild";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { work, output, write, type Project } from "./projects.ts";
import { css, type Case } from "./fixture.ts";

export const probes = ["packed", "inline"] as const;
export type Target = Project | (typeof probes)[number];
export const root = (p: Target) => (p === "packed" || p === "inline" ? join(work, p) : output(p));
export function prepare() {
  const overhead: Partial<Record<Case, { raw: number; gzip: number }>> = {};
  for (const route of ["pair", "many"] as const) {
    const orig = readFileSync(join(output("ralts"), route, "index.html"), "utf8");
    const clean = orig.replaceAll(/ data-ralts-[\w-]+="[^"]*"/g, "");
    overhead[route] = {
      raw: Buffer.byteLength(orig) - Buffer.byteLength(clean),
      gzip: gzipSync(orig).length - gzipSync(clean).length,
    };
    const html = orig.replaceAll(/<link rel="modulepreload"[^>]*>/g, "");
    const entry = html.match(/<script type="module" src="([^"]+)"><\/script>/);
    if (!entry) throw Error("Unexpected ralts output");
    const code = buildSync({
      entryPoints: [join(output("ralts"), entry[1])],
      write: false,
      bundle: true,
      minify: true,
      format: "esm",
      target: "es2022",
    }).outputFiles[0].text;
    for (const p of probes) {
      write(join(root(p), "bench.css"), css);
      if (p === "packed") write(join(root(p), route, "packed.js"), code);
      const tag =
        p === "packed"
          ? '<script type="module" src="packed.js"></script>'
          : '<script type="module">' + code + "</script>";
      write(
        join(root(p), route, "index.html"),
        html.replace(entry[0], () => tag),
      );
    }
  }
  return overhead;
}
