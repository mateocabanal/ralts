import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const generator = resolve("packages/create-ralts/dist/cli.js");
const cli = resolve("dist/cli.js");
const version = JSON.parse(await readFile("package.json", "utf8")).version;

async function fixture(t) {
  const cwd = await mkdtemp(join(tmpdir(), "ralts-scaffold-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  function run(args, status = 0, agent = "npm/11") {
    const r = spawnSync(process.execPath, [generator, ...args], {
      cwd, encoding: "utf8", env: { ...process.env, npm_config_user_agent: agent },
    });
    assert.equal(r.status, status, r.stdout + r.stderr);
    return r.stdout + r.stderr;
  }
  return { cwd, run };
}

test("help, version and invalid inputs never create a site", async t => {
  const { cwd, run } = await fixture(t);
  assert.match(run(["--help"]), /--no-install/);
  assert.equal(run(["-v"]).trim(), version);
  for (const args of [[], ["a", "b"], ["a", "--template", "oops"], ["a", "--base", "../"],
    ["a", "-p", "wrong"], ["a", "--typo"]]) run(args, 1);
  assert.deepEqual(await readdir(cwd), []);
});

test("current directory accepts git metadata, preserves user files and rejects symlinks", async t => {
  const { cwd, run } = await fixture(t);
  await mkdir(join(cwd, ".git"));
  await writeFile(join(cwd, ".gitignore"), "important");
  assert.match(run([".", "--no-install", "-p", "npm"], 0, "bun/1.4"), /npm run dev/);
  assert.equal(await readFile(join(cwd, ".gitignore"), "utf8"), "important");
  const before = await readFile(join(cwd, "package.json"), "utf8");
  assert.match(run([".", "-t", "minimal", "--no-install"], 1), /not empty/);
  assert.equal(await readFile(join(cwd, "package.json"), "utf8"), before);
  await mkdir(join(cwd, "target"));
  await symlink(join(cwd, "target"), join(cwd, "link"), "junction");
  assert.match(run(["link", "--no-install"], 1), /symlink/);
  assert.deepEqual(await readdir(join(cwd, "target")), []);
});

test("both templates type-check, build and use the matching release and requested prefix", async t => {
  const { cwd, run } = await fixture(t);
  const args = ["Nested/My Project", "--base", "/docs/", "--no-install"];
  assert.match(run(args), /npm run dev/);
  assert.match(run(["--yes", "-t", "minimal", "--no-install"], 0, "bun/1.4"), /bun run dev/);
  for (const [folder, name, route] of [
    ["Nested/My Project", "my-project", "/docs/"], ["my-ralts-app", "my-ralts-app", "/"],
  ]) {
    const root = join(cwd, folder);
    const read = path => readFile(join(root, path), "utf8");
    const pkg = JSON.parse(await read("package.json"));
    assert.equal(pkg.name, name);
    assert.equal(pkg.devDependencies.ralts,
      `https://github.com/mateocabanal/ralts/releases/download/v${version}/ralts-${version}.tgz`);
    assert.match(await read(".gitignore"), /_site/);
    assert.ok(!existsSync(join(root, "node_modules")));
    await mkdir(join(root, "node_modules"));
    await symlink(resolve("."), join(root, "node_modules/ralts"), "junction");
    await symlink(resolve("node_modules/@types"), join(root, "node_modules/@types"), "junction");
    const result = spawnSync(process.execPath, [cli, "build", "--check"], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const report = JSON.parse(await read("_site/ralts.json"));
    assert.equal(report.base, route);
    assert.equal(report.pages[0].route, route);
    const html = await read("_site/index.html");
    if (name === "my-project") {
      assert.match(html, /href="\/docs\/style.css"/);
      assert.match(html, /3 layers/);
      assert.ok(report.pages[0].initial > 0);
    } else {
      assert.doesNotMatch(html, /<script/);
      assert.equal(report.pages[0].total, 0);
    }
  }
});
