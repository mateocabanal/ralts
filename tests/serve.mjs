import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

async function start(t, root, command) {
  const child = spawn(process.execPath, [resolve("dist/cli.js"), command, root, "--port", "0"]);
  t.after(() => child.kill());
  let log = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { log += chunk; });
  async function until(text) {
    for (let i = 0; i < 150; i++) {
      if (log.includes(text)) return;
      if (child.exitCode !== null) break;
      await wait(60);
    }
    assert.fail("Missing " + text + " in " + log);
  }
  await until("http://127.0.0.1:");
  return { url: log.match(/http:\/\/127\.0\.0\.1:\d+\S+/)[0], until };
}

test("dev rebuilds, preserves the working site on errors and preview serves exact output", async t => {
  const root = await mkdtemp(join(tmpdir(), "ralts-serve-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const { scaffold } = await import("../packages/create-ralts/dist/project.js");
  await scaffold({directory: root, template: "minimal", manager: "npm", base: "/demo/"}, "0.1.0");
  const { url, until } = await start(t, root, "dev");
  assert.ok(url.endsWith("/demo/"));
  const home = await fetch(new URL("/", url));
  assert.equal(home.url, url);
  assert.match(await home.text(), /EventSource/);
  assert.equal((await fetch(url + "missing")).status, 404);
  const file = join(root, "pages/index.tsx");
  const source = await readFile(file, "utf8");
  await writeFile(file, "export default function Broken(){return 3}");
  await until("Build failed.");
  assert.match(await (await fetch(url)).text(), /Hello, ralts/);
  await writeFile(file, source.replace("Hello, ralts", "Updated"));
  const output = join(root, "_site/index.html");
  for (let i = 0; i < 120; i++) {
    if ((await readFile(output, "utf8").catch(() => "")).includes("Updated")) break;
    await wait(50);
  }
  const expected = await readFile(output, "utf8");
  assert.match(expected, /Updated/);
  assert.doesNotMatch(expected, /EventSource/);
  const preview = await start(t, root, "preview");
  assert.equal(await (await fetch(preview.url)).text(), expected);
});
