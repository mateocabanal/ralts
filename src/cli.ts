#!/usr/bin/env node
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type Config } from "./compiler/index.js";
import { basePath } from "./compiler/config.js";

const usage = "Usage: ralts check [root] | ralts build [root] [--base /repo/] [--check]";

function check(root: string) {
  const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
  const result = spawnSync(process.execPath, [tsc, "--project", root, "--noEmit"], { stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status === 0;
}

async function main([command, ...args]: string[]) {
  if (command === "--help") return console.log(usage);
  if (command !== "build" && command !== "check") throw Error(usage);
  const root = resolve(args[0] && !args[0].startsWith("--") ? args.shift()! : ".");
  if (command === "check" && args.length) throw Error(usage);
  let verify = command === "check";
  let base: Config["base"];
  while (args.length) {
    const option = args.shift();
    if (option === "--check" && !verify) verify = true;
    else if (option === "--base" && args.length && !base) base = basePath(args.shift()!);
    else throw Error(usage);
  }
  if (verify && !check(root)) {
    process.exitCode = 1;
    return;
  }
  if (command === "check") return;
  const path = resolve(root, "ralts.config.ts");
  if (!existsSync(path) && existsSync(resolve(root, "mreact.config.ts"))) {
    throw Error("Rename mreact.config.ts to ralts.config.ts and update its package imports.");
  }
  const config: Config = existsSync(path) ? (await import(pathToFileURL(path).href)).default : {};
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw Error("ralts.config.ts must default-export a configuration object.");
  }
  const result = await build({ ...config, root, base: base ?? config.base });
  console.table(result.pages);
  console.log("JS bytes gzip. Static output in " + result.output);
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
