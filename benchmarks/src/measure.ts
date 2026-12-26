import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cpus, release, platform, arch, totalmem } from "node:os";
import assert from "node:assert/strict";
import { projects, work, write } from "./projects.ts";
import { routes, type Case } from "./fixture.ts";
import { probes, prepare, root, type Target } from "./probes.ts";
import { serve, type Site } from "./server.ts";
import { pair, staticCheck, profile, cpu, viewport } from "./browser.ts";

const smoke = process.argv.includes("--smoke");
const rounds = smoke ? 1 : Number(process.env.RUNS || 7);
const overhead = prepare();
const browser = await chromium.launch({ channel: "chrome" });
const sites = new Map<Target, Site>();
const save = (key: string, data: unknown, pretty = false) =>
  write("results/" + key + ".json", JSON.stringify(data, null, pretty ? 2 : undefined) + "\n");
type Sample = Awaited<ReturnType<typeof pair>>["cold"];
function compact({ fp, screenshot, timing, paths, files, ...rest }: Sample) {
  return rest;
}
export type Row = {
  round: number;
  route: Case;
  p: Target;
  cold: ReturnType<typeof compact>;
  warm: ReturnType<typeof compact>;
};
const rows: Row[] = [];
const parity: any[] = [];
const network: any[] = [];
const refs = new Map<string, Awaited<ReturnType<typeof staticCheck>>>();
function check(route: Case, p: Target, key: string, fp: ReturnType<typeof refs.get>) {
  assert.ok(fp);
  if (p === "vanilla") refs.set(route + key, fp);
  const base = refs.get(route + key)!;
  if (fp.hash !== base.hash) {
    console.error(route, p, key, "length", fp.spec.length, base.spec.length);
    const i = fp.spec.findIndex((v, i) => JSON.stringify(v) !== JSON.stringify(base.spec[i]));
    console.error("diff", i, fp.spec[i], base.spec[i]);
  }
  assert.equal(fp.hash, base.hash, route + " layout " + p + " " + key);
  assert.equal(fp.screenshot, base.screenshot, route + " pixels " + p + " " + key);
  return { hash: fp.hash, screenshot: fp.screenshot };
}
try {
  for (const p of [...projects, ...probes]) sites.set(p, await serve(root(p)));
  const meta = {
    when: new Date().toISOString(),
    node: process.version,
    chrome: browser.version(),
    os: [platform(), release(), arch()],
    chip: cpus()[0].model,
    cores: cpus().length,
    ram: totalmem(),
    cpu,
    profile,
    viewport,
    rounds,
    overhead,
    packages: JSON.parse(readFileSync("package.json", "utf8")).devDependencies,
  };
  for (let i = 0; i < rounds; i++) {
    for (const route of [...routes.slice((i + 2) % 4), ...routes.slice(0, (i + 2) % 4)]) {
      const group: Target[] = [...projects];
      if (route === "pair" || route === "many") group.push(...probes);
      const order = [...group.slice(i % group.length), ...group.slice(0, i % group.length)];
      for (const p of order) {
        const site = sites.get(p)!;
        if (smoke) console.log("Checking", route, p);
        const off = smoke ? check(route, p, "off", await staticCheck(browser, site, route)) : null;
        const { cold, warm } = await pair(browser, site, route, smoke, !smoke);
        if (smoke) {
          const on = check(route, p, "on", { ...cold.fp!, screenshot: cold.screenshot! });
          parity.push({ p, route, off, on });
        } else {
          assert.ok(warm);
          if (i === 0)
            network.push({
              p,
              route,
              files: cold.files,
              paths: cold.paths,
              timing: cold.timing,
              warm: warm.files,
            });
          rows.push({ round: i + 1, p, route, cold: compact(cold), warm: compact(warm) });
        }
      }
      if (!smoke) {
        console.log(new Date().toISOString(), i + 1, route, rows.length);
        write(join(work, "checkpoint.json"), JSON.stringify(rows));
      }
    }
  }
  if (smoke) save("parity", parity, true);
  else {
    save("samples", rows);
    save("environment", meta, true);
    save("network", network, true);
    save("builds", JSON.parse(readFileSync(join(work, "builds.json"), "utf8")), true);
  }
} finally {
  for (const s of sites.values()) s.close();
  await browser.close();
}
