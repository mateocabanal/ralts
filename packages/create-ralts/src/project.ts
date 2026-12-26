import { lstat, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Options } from "./options.js";

const templates = fileURLToPath(new URL("../templates/", import.meta.url));

async function destination(directory: string) {
  const root = resolve(directory);
  const info = await lstat(root).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  });
  const files = new Set<string>();
  if (info) {
    if (!info.isDirectory()) throw Error(root + " must be a directory and cannot be a symlink.");
    for (const name of await readdir(root)) {
      if (![".git", ".gitignore", ".DS_Store"].includes(name)) {
        throw Error(root + " is not empty. Choose a new directory or start in an empty one.");
      }
      files.add(name);
    }
  }
  return { root, files };
}

export async function scaffold(options: Options, version: string) {
  const { root, files } = await destination(options.directory);
  const name = basename(root).toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 214).replace(/^-+|-+$/g, "");
  const pkg = {
    name: !name || ["ralts", "node-modules", "favicon-ico"].includes(name) ? "ralts-site" : name,
    private: true,
    version: "0.0.0",
    type: "module",
    engines: { node: ">=24" },
    scripts: {
      dev: "ralts dev",
      check: "ralts check",
      build: "ralts build --check",
      preview: "ralts preview",
    },
    devDependencies: {
      ralts: `https://github.com/mateocabanal/ralts/releases/download/v${version}/ralts-${version}.tgz`,
      typescript: "6.0.3",
      "@types/node": "^24",
    },
  };

  // Load the complete template before creating anything. Never truncate an existing file.
  const output = new Map([["package.json", JSON.stringify(pkg, null, 2) + "\n"]]);
  for (const dir of ["common", options.template]) {
    const source = join(templates, dir);
    for (const item of await readdir(source, { recursive: true, withFileTypes: true })) {
      if (!item.isFile()) continue;
      const file = join(item.parentPath, item.name);
      const relative = file.slice(source.length + 1);
      const target = relative === "gitignore" ? ".gitignore" : relative;
      if (files.has(target)) continue;
      const data = await readFile(file, "utf8");
      output.set(target, data.replaceAll("__BASE__", options.base).replaceAll("__PM__", options.manager));
    }
  }
  for (const [path, content] of output) {
    const file = join(root, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content, { flag: "wx" });
  }
  return root;
}
