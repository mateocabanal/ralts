import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("a consumer can check and build TypeScript pages, config and loaders", async t => {
  const root = await mkdtemp(join(tmpdir(), "ralts-consumer-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "pages"));
  await mkdir(join(root, "node_modules"));
  await symlink(resolve("."), join(root, "node_modules/ralts"), "junction");
  const put = (name, text) => writeFile(join(root, name), text);
  const read = name => readFile(join(root, "_site", name), "utf8");
  function cli(args, status = 0) {
    const result = spawnSync(process.execPath, [resolve("dist/cli.js"), ...args], { cwd: root, encoding:"utf8" });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    return output;
  }
  await put("package.json", '{"type":"module","name":"sample"}');
  await put("tsconfig.json", JSON.stringify({
    extends: "ralts/tsconfig.json", include: ["ralts.config.ts", "pages", "controls.tsx"],
  }));
  assert.match(cli(["--help"]), /Usage: ralts check/);
  await put("mreact.config.ts", "export default {base:'/previous/'}");
  assert.match(cli(["build"], 1), /Rename mreact.config.ts to ralts.config.ts/);
  await rm(join(root, "mreact.config.ts"));
  await put("ralts.config.ts", `
    import type { Config } from "ralts/build";
    export default {
      base: "/demo/",
      loaders: { ".note": text => "export default function Note(){return <html><head/><body>{" +
        JSON.stringify(text) + "}</body></html>}" },
    } satisfies Config;
  `);
  await put("pages/about.note", "A < B");
  await put("controls.tsx", `
    import type { ClientComponent } from "ralts";
    export const A = (({ label }) => {
      "use client";
      return <button onClick={e => {e.currentTarget.disabled = true}}>{label}</button>;
    }) satisfies ClientComponent<{ label: string }>;
    export const B = (() => { "use client"; return <aside>DEFER_ME</aside> }) as ClientComponent;
  `);
  const source = `
    import type { Page } from "ralts";
    import { A, B } from "../controls.tsx";
    const Main: Page = ({ base }) => <html><head/><body>
      <a href={base}>Home</a><A label="ok"/><B client:idle />
    </body></html>;
    export default Main;
  `;
  await put("pages/index.tsx", source);
  cli(["check"]);
  cli(["build", "--check"]);
  const html = await read("index.html");
  assert.match(html, /href="\/demo\/"/);
  assert.match(html, /data-ralts-when="idle"/);
  assert.match(await read("about/index.html"), /A &lt; B/);
  for (const [,file] of html.matchAll(/"\/demo\/(assets\/[^"]+\.js)"/g)) {
    assert.doesNotMatch(await read(file), /DEFER_ME/);
  }
  cli(["build", "--base", "/override/"]);
  const before = await read("index.html");
  assert.match(before, /href="\/override\/"/);
  await put("pages/index.tsx", source.replace('label="ok"', "label={123}"));
  assert.match(cli(["build","--check"], 1), /TS2322/);
  assert.equal(await read("index.html"), before);
});
