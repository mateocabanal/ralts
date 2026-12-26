#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { options } from "./options.js";
import { scaffold } from "./project.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

async function main() {
  const config = await options(version);
  if (!config) return;
  const { template, manager, install } = config;
  const root = await scaffold(config, version);
  const path = relative(process.cwd(), root);
  // Quote POSIX paths for the printed instructions. The installer always receives a cwd.
  const cd = path ? "cd " + (/^[a-zA-Z0-9_./-]+$/.test(path) && !path.startsWith("-")
    ? path : "'" + (path.startsWith("-") ? "./" : "") + path.replaceAll("'", "'\\''") + "'") : "";
  console.log("Created " + template + " site in " + root);
  if (install) {
    console.log("Installing dependencies with " + manager + "…");
    const result = spawnSync(manager, ["install"], {
      cwd: root, stdio: "inherit", shell: process.platform === "win32",
    });
    if (result.error || result.status !== 0) {
      throw Error("Install failed. Your files are in " + root + ". Run " + manager + " install there to retry.");
    }
  }
  const steps = [cd, install ? "" : manager + " install", manager + " run dev"].filter(Boolean);
  console.log("\nStart developing\n\n  " + steps.join("\n  "));
  console.log("\nEdit pages/index.tsx. Run " + manager + " run build to generate _site/.\n");
}

main().catch(error => {
  console.error(error.name === "AbortError" ? "\nSetup cancelled." : "create-ralts: " + error.message);
  process.exitCode = error.name === "AbortError" ? 130 : 1;
});
