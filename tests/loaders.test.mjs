import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { build } from "ralts/build";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "ralts-loader-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "pages"));
  return {
    root,
    put: (name, text) => writeFile(join(root, name), text),
    get: name => readFile(join(root, "_site", name), "utf8"),
  };
}

test("a loader produces the same static page as direct TSX with no client code", async t => {
  const {root, put, get} = await fixture(t);
  const plain = text => 'export default function Page(){return <html><head/><body><p>{' +
    JSON.stringify(text) + '}</p></body></html>}';
  await put("pages/index.note", "A < B");
  await assert.rejects(build({ root }), /No supported page/);
  const loaded = await build({ root, loaders: { ".note": plain } });
  const html = await get("index.html");
  assert.match(html, /A &lt; B/);
  assert.doesNotMatch(html, /script|data-ralts/);
  assert.equal(loaded.pages[0].total, 0);
  await put("pages/index.tsx", plain("A < B"));
  await assert.rejects(build({ root, loaders: { ".note": plain } }), /same route/);
  const direct = await build({ root });
  assert.equal(await get("index.html"), html);
  assert.deepEqual(direct.pages, loaded.pages);
});

test("one transform per file feeds server rendering, eager imports and lazy exports", async t => {
  const {root, put, get} = await fixture(t);
  await put("pages/index.view", 'import {A,B} from "../buttons.view";' +
    'export default function Page(){return <html><head/><body><A/><B client:visible/></body></html>}');
  await put("buttons.view", 'export function A(){"use client";return <p>EAGER_LABEL</p>}' +
    'export function B(){"use client";return <p>LAZY_LABEL</p>}');
  const calls = [];
  const loaders = { ".view": async (source, file) => {
    calls.push(file);
    return source.replaceAll("_LABEL", "_TRANSFORMED");
  }};
  const {pages} = await build({ root, loaders });
  assert.deepEqual(calls.sort(), ["buttons.view","pages/index.view"]);
  const html = await get("index.html");
  assert.match(html, /EAGER_TRANSFORMED/);
  assert.match(html, /LAZY_TRANSFORMED/);
  assert.ok(pages[0].total > pages[0].initial);
  const initial = await Promise.all([...html.matchAll(/"\/(assets\/[^"]+\.js)"/g)].map(([,path]) => get(path)));
  assert.match(initial.join(""), /EAGER_TRANSFORMED/);
  assert.doesNotMatch(initial.join(""), /LAZY_TRANSFORMED|EAGER_LABEL/);
  await put("buttons.view", 'export function A(){"use client";return <p>NEW_LABEL</p>}'+
    'export function B(){"use client";return <p>SECOND_LABEL</p>}');
  await build({ root, loaders });
  assert.match(await get("index.html"), /NEW_TRANSFORMED/);
  assert.equal(calls.length, 4);
});

test("invalid registrations and failed transforms preserve the last good output", async t => {
  const {root, put, get} = await fixture(t);
  await put("pages/index.note", "export default function Home(){return <html><head/><body>OK</body></html>}");
  await build({root, loaders:{".note": source => source}});
  const before = await get("index.html");
  await assert.rejects(build({root, loaders:{"*": () => ""}}), /extension/);
  await assert.rejects(build({root, loaders:{".note": () => undefined}}), /must return TSX/);
  await assert.rejects(build({root, loaders:{".note": () => {throw Error("bad input")}}}), /bad input/);
  assert.equal(await get("index.html"), before);
});
