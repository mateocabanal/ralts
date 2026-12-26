import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { projects, work, folder, generate, framework, output, write, type Project } from "./projects.ts";
import { routes } from "./fixture.ts";

const bin = (name: string) => resolve("node_modules/.bin/" + name);
const commands = {
  vanilla: [],
  ralts: [join(framework, "dist/cli.js"), "build"],
  astro: [bin("astro"), "build"],
  preact: [bin("astro"), "build"],
  svelte: [bin("vite"), "build"],
  next: [bin("next"), "build"],
  nuxt: [bin("nuxt"), "generate"],
};
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  ASTRO_TELEMETRY_DISABLED: "1",
  NUXT_TELEMETRY_DISABLED: "1",
  NUXT_NO_TELEMETRY: "1",
  CI: "1",
  NODE_ENV: "production",
  NO_COLOR: "1",
};
if (!existsSync(commands.ralts[0])) throw Error("Compile ralts first or set RALTS_ROOT.");
const selected = projects.filter((p) => !process.env.ONLY || process.env.ONLY.split(",").includes(p));
const runs = Number(process.env.BUILDS || 1);
const timings: Partial<Record<Project, number[]>> = {};
mkdirSync(work, { recursive: true });
let failed = false;
for (let i = 0; i < runs; i++)
  for (const p of [...selected.slice(i % selected.length), ...selected.slice(0, i % selected.length)]) {
    const dir = folder(p);
    rmSync(dir, { recursive: true, force: true });
    generate(p);
    const start = performance.now();
    try {
      const logs = commands[p].length
        ? execFileSync(process.execPath, commands[p], {
            cwd: dir,
            env,
            encoding: "utf8",
            stdio: "pipe",
            timeout: 150000,
            maxBuffer: 8 * 1024 * 1024,
          })
        : "";
      const elapsed = Math.round(performance.now() - start);
      write(join(work, p + ".log"), logs);
      for (const r of routes) {
        const html = readFileSync(join(output(p), r, "index.html"), "utf8");
        if (!html.includes("How cache lines travel") || !html.includes("Pass 6"))
          throw Error("Missing article in " + r);
      }
      if (p !== "vanilla") (timings[p] ??= []).push(elapsed);
      console.log(p, i + 1, p === "vanilla" ? "generated" : elapsed + " ms");
    } catch (e: any) {
      const error = (e.stdout || "") + "\n" + (e.stderr || "") + "\n" + e.message;
      write(join(work, p + ".log"), error);
      console.error(p, error.slice(0, 1000));
      failed = true;
    }
  }
if (failed) process.exitCode = 1;
else if (!process.env.ONLY) write(join(work, "builds.json"), JSON.stringify(timings));
