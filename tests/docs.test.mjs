import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

// Use the literal, filename-labelled code fences that readers copy.
async function snippets(document) {
  const markdown = await readFile(document, "utf8");
  const snippets = new Map();
  const blocks = /\*\*`([^`]+)`\*\*\n\n```(?:ts|tsx|json)\n([\s\S]*?)\n```/g;
  for (const [, file, source] of markdown.matchAll(blocks)) {
    assert.match(file, /^(?:(?:pages|components)\/)?[\w.-]+\.(?:tsx?|json)$/);
    assert.ok(!snippets.has(file), "duplicate example " + file);
    snippets.set(file, source);
  }
  return snippets;
}

test("the README, tutorial, components and loader build as a consumer", async t => {
  const root = await mkdtemp(join(tmpdir(), "ralts-docs-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = async (file, text) => {
    const path = join(root, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  };
  const example = async (document, files) => {
    const blocks = await snippets(document);
    assert.deepEqual([...blocks.keys()].sort(), files.sort(), document);
    for (const [file, source] of blocks) await put(file, source);
  };
  const run = (...args) => {
    const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  };
  const cli = resolve("dist/cli.js");
  const report = async () => JSON.parse(await readFile(join(root, "_site/ralts.json"), "utf8")).pages;
  await put("package.json", '{"type":"module","private":true}');
  await mkdir(join(root, "node_modules"));
  await symlink(resolve("."), join(root, "node_modules/ralts"), "junction");
  await example("docs/getting-started.md", [
    "pages/index.tsx", "pages/lab.tsx", "components/LineCounter.tsx", "tsconfig.json",
  ]);
  run(cli, "build", "--check");
  const pages = await report();
  assert.equal(pages.find(p => p.route === "/").total, 0);
  assert.ok(pages.find(p => p.route === "/lab/").initial > 0);

  await example("docs/components.md", ["components/Width.tsx", "components/Address.tsx"]);
  await example("README.md", ["pages/index.tsx", "components/Counter.tsx"]);
  await example("docs/build.md", ["ralts.config.ts", "build.ts"]);
  await put("pages/about.note", "A < B");
  await put("pages/examples.tsx", `
    import { Address } from "../components/Address.tsx";
    import { Width } from "../components/Width.tsx";
    export default function Examples() {
      return <html><head/><body><Width/><Address client:visible /></body></html>
    }`);
  const config = JSON.parse(await readFile(join(root, "tsconfig.json"), "utf8"));
  config.include.push("build.ts");
  await put("tsconfig.json", JSON.stringify(config));
  run(cli, "build", "--check");
  const checked = await report();
  assert.ok(checked.every(p => p.route.startsWith("/notes/")));
  assert.ok(checked.find(p => p.route === "/notes/examples/").deferred.length);
  assert.match(await readFile(join(root, "_site/about/index.html"), "utf8"), /A &lt; B/);
  run("build.ts");
  assert.deepEqual(await report(), checked);
});
