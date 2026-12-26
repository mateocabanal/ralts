import { readFileSync } from "node:fs";
import { projects, labels, write, type Project } from "./projects.ts";
import { probes, type Target } from "./probes.ts";
import { routes, type Case } from "./fixture.ts";
import type { Row } from "./measure.ts";
import assert from "node:assert/strict";

const read = (name: string) => JSON.parse(readFileSync("results/" + name + ".json", "utf8"));
const env = read("environment");
const rows: Row[] = read("samples");
const builds: Record<Project, number[]> = read("builds");
const parity: {
  route: Case;
  p: Target;
  on: { hash: string; screenshot: string };
  off: { hash: string; screenshot: string };
}[] = read("parity");
assert.ok(env.rounds > 0);
assert.equal(rows.length, parity.length * env.rounds);
for (const state of parity) {
  const baseline = parity.find((r) => r.p === "vanilla" && r.route === state.route)!;
  assert.deepEqual(state.off, baseline.off);
  assert.deepEqual(state.on, baseline.on);
}
for (const { p, route, cold, warm } of rows) {
  for (const v of [cold, warm]) {
    assert.ok(v.fcp && v.initial.bytes >= v.initial.html && v.total.bytes >= v.initial.bytes);
    if (route !== "article") assert.ok(v.ready && v.burst != null);
    if (route === "mixed") assert.ok(v.activate && v.activate > 0);
  }
  if (p === "ralts" && route === "article") assert.equal(cold.initial.js + cold.inline, 0);
  if (p === "ralts" && route === "mixed") assert.ok(!cold.initial.trace && cold.total.trace);
}
const names: Record<Target, string> = {
  ...labels,
  packed: "ralts · single file",
  inline: "ralts · inline",
};
const titles: Record<Case, string> = {
  article: "Static article",
  pair: "Two counters",
  many: "128 counters",
  mixed: "Two counters and a deferred simulator",
};
const metrics = (s: Row["cold"]) => ({
  bytes: s.initial.bytes,
  requests: s.initial.requests,
  html: s.initial.html,
  js: s.initial.js,
  inline: s.inline,
  fcp: s.fcp,
  lcp: s.lcp,
  ready: s.ready,
  lag: s.ready == null ? null : Math.max(0, s.ready - s.fcp!),
  script: s.script,
  task: s.task,
  blocking: s.blocking,
  burst: s.burst,
  activate: s.activate,
  extra: s.total.bytes - s.initial.bytes,
  total: s.total.bytes,
});
type Metric = keyof ReturnType<typeof metrics>;
function summary(series: (number | null | undefined)[]) {
  const v = series.filter((n): n is number => n != null && Number.isFinite(n)).sort((a, b) => a - b);
  if (!v.length) return null;
  function q(p: number) {
    const x = p * (v.length - 1),
      i = Math.floor(x);
    return +(v[i] + (v[Math.ceil(x)] - v[i]) * (x - i)).toFixed(2);
  }
  return { median: q(0.5), p25: q(0.25), p75: q(0.75), n: v.length };
}
type Stats = Record<Metric, ReturnType<typeof summary>>;
function summarize(list: Row[], key: "cold" | "warm"): Stats {
  const data = list.map((r) => metrics(r[key]));
  return Object.fromEntries(
    (Object.keys(data[0]) as Metric[]).map((k) => [k, summary(data.map((v) => v[k]))]),
  ) as Stats;
}
const text = [
  "# Static framework benchmark",
  "",
  `${env.rounds} cold and ${env.rounds} warm visits per page and target in Chrome ${env.chrome} on ${env.chip}. CPU slowdown ×${env.cpu}, ${env.profile.latency} ms emulated latency, ${(8 * env.profile.downloadThroughput) / 1e6} Mbps down. See the [method and caveats](../README.md) before comparing small differences.`,
  "",
  "Timings are medians in ms. Brackets give the 25th–75th percentiles. Bytes are gzip response bodies. Initial totals include the document, inline code, CSS, external scripts and data. A dash means the metric does not apply or was unavailable.",
  "",
];
function table(header: string[], values: string[][]) {
  text.push(
    "| " + header.join(" | ") + " |",
    "| --- |" +
      header
        .slice(1)
        .map(() => " ---: |")
        .join(""),
    ...values.map((row) => "| " + row.join(" | ") + " |"),
    "",
  );
}
function fmt(x: ReturnType<typeof summary>, spread = false, decimals = 0) {
  if (!x) return "—";
  const f = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: decimals });
  return f(x.median) + (spread ? " [" + f(x.p25) + "–" + f(x.p75) + "]" : "");
}
const data = [];
for (const route of routes) {
  const group: Target[] = [...projects];
  if (route === "pair" || route === "many") group.push(...probes);
  const result = group.map((p) => {
    const list = rows.filter((r) => r.route === route && r.p === p);
    assert.equal(list.length, env.rounds);
    assert.equal(new Set(list.map((r) => r.round)).size, env.rounds);
    assert.ok(parity.some((x) => x.route === route && x.p === p));
    const cold = summarize(list, "cold"),
      warm = summarize(list, "warm");
    return {
      p,
      label: names[p],
      route,
      cold,
      warm,
      earlyTrace: list.filter((r) => r.cold.initial.trace).length,
    };
  });
  data.push(...result);
  text.push("## " + titles[route], "", "### Cold navigation", "");
  table(
    ["Implementation", "Initial B", "Requests", "FCP", "LCP", "All enabled", "Lag", "Script", "Burst"],
    result.map(({ label, cold: s }) => [
      label,
      fmt(s.bytes),
      fmt(s.requests),
      fmt(s.fcp, true),
      fmt(s.lcp),
      fmt(s.ready, true),
      fmt(s.lag),
      fmt(s.script, false, 1),
      fmt(s.burst, true, 1),
    ]),
  );
  text.push("### Transfer breakdown and repeat navigation", "");
  table(
    ["Implementation", "HTML B", "External JS B", "Inline B¹", "Warm B", "Warm FCP", "Warm enabled"],
    result.map(({ label, cold: s, warm: w }) => [
      label,
      fmt(s.html),
      fmt(s.js),
      fmt(s.inline),
      fmt(w.bytes),
      fmt(w.fcp, true),
      fmt(w.ready, true),
    ]),
  );
  text.push(
    "¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.",
    "",
  );
  if (route === "mixed") {
    text.push("### After scrolling to the simulator", "");
    table(
      [
        "Implementation",
        "Early trace visits",
        "Added B",
        "Total B",
        "Scroll to enabled",
        "Warm scroll to enabled",
      ],
      result.map(({ label, cold: s, warm: w, earlyTrace }) => [
        label,
        String(earlyTrace),
        fmt(s.extra),
        fmt(s.total),
        fmt(s.activate, true),
        fmt(w.activate, true),
      ]),
    );
  }
}
text.push(
  "## Fresh production builds",
  "",
  "All four pages per build. Times include CLI startup. The hand-written control is generated directly and has no comparable build command.",
  "",
);
table(
  ["Implementation", "Median ms", "Individual runs in ms"],
  projects
    .filter((p) => p !== "vanilla")
    .map((p) => [labels[p], fmt(summary(builds[p])), builds[p].join(", ")]),
);
text.push(
  "## Isolated counter mounts",
  "",
  "One hot pass over 128 roots, excluding teardown, style and paint. Each path has 12 warm-ups and 60 timed passes. The counter-only alternatives are hand-written estimates.",
  "",
);
const mount = read("mount");
table(
  ["Path", "Median ms [IQR]", "Standalone JS B"],
  Object.entries(mount.times).map(([key, times]) => [
    key,
    fmt(summary(times as number[]), true, 2),
    String(mount.sizes[key]),
  ]),
);
text.push(
  "## Packaging experiments",
  "",
  "The single-file and inline rows use the same ralts output rebundled with esbuild. They are benchmark-only experiments. Both change caching and module layout. See [probes.ts](../src/probes.ts).",
  "",
  "Deleting every data-ralts-* attribute from the original document would change the following byte counts. These are size diagnostics only. Those attributes currently carry required binding information.",
  "",
);
table(
  ["Page", "Raw B saved", "Gzip B saved"],
  (["pair", "many"] as const).map((route) => [
    titles[route],
    String(env.overhead[route].raw),
    String(env.overhead[route].gzip),
  ]),
);
text.push(
  "[Samples](samples.json) · [Quartiles](summary.json) · [Network log](network.json) · [Parity hashes](parity.json) · [Machine and versions](environment.json) · [Compiled module hashes](inputs.json)",
  "",
);
write("results/summary.json", JSON.stringify(data, null, 2) + "\n");
write("results/report.md", text.join("\n"));
