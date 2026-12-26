import { build, type Plugin } from "esbuild";
import { dirname, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import type { Boundary, Page } from "./render.js";
import { runtime, shared } from "./modules.js";
import type { Sources } from "./sources.js";
import type { Budgets, Sizes } from "./config.js";

export type Entry = { entry?: string; preload: string[]; sizes: Sizes };

function entrySource(roots: Boundary[]) {
  const lines = ['import {start} from ' + JSON.stringify(runtime("runtime/start"))];
  for (const { id, mode } of roots) {
    const spec = JSON.stringify("mount:" + id);
    if (mode === "load" || mode === "only") {
      lines.push('import m' + id + ' from ' + spec, 'start("' + id + '",m' + id + ')');
    } else {
      lines.push('import {' + mode + ' as t' + id + '} from ' + JSON.stringify(runtime("runtime/activation")),
        'start("' + id + '",async el=>{const m=await import(' + spec +
          ');return el.isConnected?m.default(el):()=>{}},t' + id + ')');
    }
  }
  return lines.join(";\n");
}

function entries(root: string, pages: Page[], input: Sources): Plugin {
  const targets = new Map<string, Boundary>();
  const names = new Map<string, Set<string>>();
  for (const page of pages) for (const target of page.roots) {
    targets.set(target.id, target);
    if (!names.has(target.file)) names.set(target.file, new Set());
    names.get(target.file)!.add(target.name);
  }
  return { name: "ralts-browser", setup(builder) {
    builder.onResolve({ filter: /^(page|mount|part):/ }, args => {
      const [namespace, path] = args.path.split(":");
      return { namespace, path };
    });
    builder.onLoad({ namespace: "page", filter: /.*/ }, ({ path }) =>
      ({ contents: entrySource(pages[Number(path)].roots), resolveDir: root }));
    builder.onLoad({ namespace: "mount", filter: /.*/ }, ({ path }) => {
      const { file, name, mode } = targets.get(path)!;
      const source = names.get(file)!.size > 1 ? "part:" + path : resolve(root, file);
      const only = mode === "only";
      return { resolveDir: root, contents: [
        'import {' + name + ' as component} from ' + JSON.stringify(source),
        'import {' + (only ? "mountOnly" : "mount") + ' as apply} from ' +
          JSON.stringify(runtime(only ? "runtime/only" : "runtime/bind")),
        'export default el=>apply(el,component)',
      ].join(";\n") };
    });
    builder.onLoad({ namespace: "part", filter: /.*/ }, async ({ path }) => {
      const { file, name } = targets.get(path)!;
      const source = resolve(root, file);
      const { isolate } = await import("./split.js");
      const part = isolate(await input.read(source), name, file);
      return {
        contents: part ?? 'export {' + name + '} from ' + JSON.stringify(source),
        resolveDir: dirname(source), loader: "tsx",
      };
    });
  } };
}

export async function browser(root: string, pages: Page[], budgets: Budgets, input: Sources) {
  const plans: Entry[] = pages.map(() => ({ preload: [], sizes: { initial: 0, deferred: [], total: 0 } }));
  const assets = new Map<string, Uint8Array>();
  const entryPoints = pages.flatMap(({ roots }, i) => roots.length ? [{ in: "page:" + i, out: "p" }] : []);
  if (!entryPoints.length) return { plans, assets };
  const result = await build({
    ...shared, absWorkingDir: root, entryPoints, outdir: "assets",
    entryNames: "[name]-[hash]", chunkNames: "c-[hash]", platform: "browser",
    write: false, metafile: true, splitting: true, minify: true, plugins: [entries(root, pages, input), ...input.plugins("browser")],
  });
  const sizes = new Map<string, number>();
  for (const output of result.outputFiles) {
    if (!output.path.endsWith(".js")) throw Error("Put styles and assets in public/ for this preview.");
    const path = relative(root, output.path);
    assets.set(path, output.contents);
    sizes.set(path, gzipSync(output.contents).length);
  }
  const { outputs } = result.metafile;
  function closure(entry: string, skip = new Set<string>()) {
    const files = new Set<string>();
    if (!skip.has(entry)) files.add(entry);
    for (const file of files) for (const imp of outputs[file].imports) {
      if (imp.kind === "import-statement" && !skip.has(imp.path)) files.add(imp.path);
    }
    return files;
  }
  const bytes = (files: Set<string>) => [...files].reduce((sum, path) => sum + sizes.get(path)!, 0);
  for (const [path, info] of Object.entries(outputs)) {
    if (!info.entryPoint?.startsWith("page:")) continue;
    const index = Number(info.entryPoint.slice(5));
    const eager = closure(path), all = new Set(eager), targets = new Set<string>();
    const deferred: number[] = [];
    for (const file of all) for (const imp of outputs[file].imports) {
      if (imp.kind !== "dynamic-import" || targets.has(imp.path)) continue;
      targets.add(imp.path);
      const branch = closure(imp.path, eager);
      deferred.push(bytes(branch));
      for (const dep of branch) all.add(dep);
    }
    const initial = bytes(eager);
    if (initial > budgets.initial || deferred.some(size => size > budgets.deferred)) {
      throw Error(pages[index].route + " exceeded its JS budget. Initial " + initial +
        " B, deferred [" + deferred.join(", ") + "] B gzip.");
    }
    plans[index] = { entry: path, preload: [...eager].filter(dep => dep !== path),
      sizes: { initial, deferred, total: bytes(all) } };
  }
  return { plans, assets };
}
