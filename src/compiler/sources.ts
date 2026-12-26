import { readFile } from "node:fs/promises";
import { extname, relative, sep } from "node:path";
import type { Plugin } from "esbuild";
import type { Loader } from "./config.js";

export function sources(root: string, loaders: Record<string, Loader> = {}) {
  const formats = new Map(Object.entries(loaders));
  for (const [ext, load] of formats) {
    if (!/^\.[a-zA-Z0-9_-]+$/.test(ext) || typeof load !== "function") {
      throw Error("Expected an extension such as .md and a loader function. Got " + ext);
    }
  }
  // A build and all its browser entries must see exactly the same transformed source.
  const cache = new Map<string, Promise<string>>();
  function read(path: string) {
    const load = formats.get(extname(path));
    if (!load) return readFile(path, "utf8");
    if (!cache.has(path)) cache.set(path, readFile(path, "utf8").then(async text => {
      const result = await load(text, relative(root, path).split(sep).join("/"));
      if (typeof result !== "string") throw Error("Loader must return TSX for " + path);
      return result;
    }));
    return cache.get(path)!;
  }

  const extensions = new Set([".tsx", ...formats.keys()]);
  function plugins(target: "build" | "browser"): Plugin[] {
    const types = target === "build" ? [...extensions] : [...formats.keys()];
    if (!types.length) return [];
    const filter = new RegExp("\\.(" + types.map(ext => ext.slice(1)).join("|") + ")$");
    return [{ name: "ralts-source", setup(builder) {
      builder.onLoad({ filter, namespace: "file" }, async ({ path }) => {
        const file = relative(root, path).split(sep).join("/");
        if (file.startsWith("../") || file.split("/").includes("node_modules")) return;
        let contents = await read(path);
        if (target === "build" && contents.includes("use client")) {
          const { mark } = await import("./mark.js");
          contents = mark(contents, file);
        }
        return { contents, loader: "tsx" };
      });
    } }];
  }
  return { extensions, read, plugins };
}
export type Sources = ReturnType<typeof sources>;
