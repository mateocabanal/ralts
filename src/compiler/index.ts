import { mkdir, mkdtemp, realpath, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { render, type Page } from "./render.js";
import { browser } from "./browser.js";
import { server } from "./modules.js";
import { sources } from "./sources.js";
import { basePath, type BuildOptions, type BuildResult } from "./config.js";

export type { BasePath, Budgets, BuildOptions, BuildResult, Config, Loader, PageReport } from "./config.js";

const format = "ralts-static-v1";

function pageName(file: string) {
  return file.slice("pages/".length, -extname(file).length);
}

function routeOf(file: string) {
  const path = pageName(file).replace(/(^|\/)index$/, "");
  if (path && !/^[\w-]+(?:\/[\w-]+)*$/.test(path)) throw Error("Invalid static route " + file);
  return path ? "/" + path + "/" : "/";
}

async function publish(next: string, output: string, scratch: string) {
  const previous = join(scratch, "previous");
  if (existsSync(output)) {
    // Upgrade a site generated before the rename. Never override an unknown current stamp.
    const current = existsSync(join(output, "ralts.json"));
    const stamp = join(output, current ? "ralts.json" : "mreact.json");
    const expected = current ? format : "mreact-static-v1";
    const contents = await readFile(stamp, "utf8").catch(() => "{}");
    if (JSON.parse(contents)?.format !== expected) throw Error("Refusing to replace an unknown output directory " + output);
    await rename(output, previous);
  }
  try {
    await rename(next, output);
  } catch (error) {
    if (existsSync(previous)) await rename(previous, output);
    throw error;
  }
}

export async function build(options: BuildOptions = {}): Promise<BuildResult> {
  const root = await realpath(resolve(options.root ?? "."));
  const base = basePath(options.base ?? "/");
  const budgets = { initial: 8192, deferred: 12288, ...options.budgets };
  if (Object.values(budgets).some(v => !Number.isSafeInteger(v) || v < 0)) throw Error("Invalid JS budget.");
  const input = sources(root, options.loaders);
  const files = (await readdir(join(root, "pages"), { recursive: true }))
    .filter(f => input.extensions.has(extname(f))).sort().map(f => "pages/" + f);
  if (!files.length) throw Error("No supported page files in pages/.");
  const routes = files.map(routeOf);
  if (new Set(routes).size !== routes.length) throw Error("Two page files have the same route.");
  const scratch = await mkdtemp(join(root, ".ralts-"));
  const next = join(scratch, "site");
  const output = join(root, "_site");
  try {
    await server(root, files, join(scratch, "build"), input);
    const pages: Page[] = [];
    for (const [i, file] of files.entries()) {
      const js = join(scratch, "build", pageName(file) + ".mjs");
      const page = (await import(pathToFileURL(js).href)).default;
      if (typeof page !== "function") throw Error(file + " must default-export a page function.");
      pages.push(await render(routes[i], page, base, root));
    }
    const { plans, assets } = await browser(root, pages, budgets, input);
    const put = async (path: string, data: string | Uint8Array) => {
      const file = resolve(next, path);
      if (!file.startsWith(next + "/")) throw Error("Invalid output path " + path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, data, { flag: "wx" });
    };
    const report = pages.map(({ route }, i) => ({
      route: base + route.slice(1), ...plans[i].sizes,
    }));
    for (const [i, page] of pages.entries()) {
      const { entry, preload } = plans[i];
      if (page.roots.length && !entry) throw Error("Missing entry for " + page.route);
      const links = preload.map(dep => '<link rel="modulepreload" href="' + base + dep + '">').join("");
      const script = entry ? '<script type="module" src="' + base + entry + '"></script>' : "";
      await put(page.route.slice(1) + "index.html", page.html.replace("</head>", links + script + "</head>"));
    }
    for (const [file, data] of assets) await put(file, data);
    await put(".nojekyll", "");
    await put("ralts.json", JSON.stringify({ format, base, pages: report }, null, 2));
    const dir = join(root, "public");
    if (existsSync(dir)) for (const file of await readdir(dir, { recursive: true, withFileTypes: true })) {
      if (file.isSymbolicLink()) throw Error("Unsupported link in public/ " + file.name);
      if (file.isFile()) {
        const source = join(file.parentPath, file.name);
        await put(source.slice(dir.length + 1), await readFile(source));
      }
    }
    await publish(next, output, scratch);
    return { output, pages: report };
  } finally {
    // If both the swap and rollback failed, retain the previous files for recovery.
    if (existsSync(output) || !existsSync(join(scratch, "previous"))) {
      await rm(scratch, { recursive: true, force: true });
    }
  }
}
