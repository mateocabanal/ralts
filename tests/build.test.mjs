import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { build } from "ralts/build";

async function project(t, files) {
  const root = await mkdtemp(join(tmpdir(), "ralts-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = async (name, source) => {
    await mkdir(dirname(join(root, name)), { recursive: true });
    await writeFile(join(root, name), source);
  };
  for (const [name, source] of Object.entries(files)) await put(name, source);
  return { root, put, read: name => readFile(join(root, "_site", name), "utf8") };
}

const page = content => 'export default function Page(){return <html><head/><body>' + content + '</body></html>}';
const counter = 'export function Counter({value}){"use client";return <button onClick={()=>{}}>{value}</button>}';
const interactive = 'import {Counter} from "../Counter.tsx";' + page('<Counter value={4}/><Counter value={9}/>');

test("async build pages ship content, copy assets, and require zero JS", async t => {
  const {root, read} = await project(t, {
    "pages/index.tsx": 'import {readFile} from "node:fs/promises"; export default async function Page({root}){' +
      'const title=await readFile(root+"/title","utf8");return <html><head/><body><h1>{title}</h1></body></html>}',
    "pages/guide/index.tsx": page("<p>Guide</p>"),
    "public/style.css": "body{}",
    "title": "AT&T <static>",
  });
  const {pages, output} = await build({root, budgets:{initial:0}});
  assert.equal(pages.length, 2);
  assert.ok(pages.every(p => p.initial === 0 && p.total === 0));
  assert.match(await read("index.html"), /AT&amp;T &lt;static&gt;/);
  assert.doesNotMatch(await read("index.html"), /script|data-ralts/);
  assert.match(await read("guide/index.html"), /Guide/);
  assert.equal(await read("style.css"), "body{}");
  assert.equal(await read(".nojekyll"), "");
  assert.deepEqual((await readdir(output)).sort(), [".nojekyll","guide","index.html","ralts.json","style.css"]);
});

test("multiple roots share one entry, props stay inert and assets honor the deployment base", async t => {
  const {root, read} = await project(t, {
    "pages/index.tsx": interactive, "Counter.tsx": counter + 'export function Unused(){ return <p>REMOVE_ME</p> }',
  });
  const {pages} = await build({root, base:"/docs/"});
  assert.equal(pages[0].route, "/docs/");
  assert.ok(pages[0].initial > 0 && pages[0].initial === pages[0].total);
  const html = await read("index.html");
  assert.doesNotMatch(html, /onclick|use client|REMOVE_ME/i);
  assert.equal((html.match(/data-ralts-root=/g) || []).length, 2);
  assert.equal((html.match(/disabled/g) || []).length, 2);
  assert.equal((html.match(/<script/g) || []).length, 1);
  const file = html.match(/src="\/docs\/(assets\/p-[A-Z0-9]+\.js)"/)[1];
  assert.doesNotMatch(await read(file), /REMOVE_ME|["']node:|ssx\.element/);
  await build({root,base:"/docs/"});
  assert.equal(await read("index.html"), html);
});

test("independent functions split and the deferred closure stays out of eager preloads", async t => {
  const {root, read, put} = await project(t, {
    "pages/index.tsx": 'import {Counter,Plot} from "../demo.tsx";'+page('<Counter value={2}/><Plot client:visible/>'),
    "demo.tsx": counter + 'export function Plot(){"use client";return <figure>DEFERRED_PLOT</figure>}',
  });
  const {pages} = await build({root});
  assert.equal(pages[0].deferred.length, 1);
  assert.ok(pages[0].initial < pages[0].total);
  const html = await read("index.html");
  assert.match(html, /DEFERRED_PLOT/);
  for (const [,file] of html.matchAll(/"\/(assets\/[^"]+\.js)"/g)) assert.doesNotMatch(await read(file), /DEFERRED_PLOT/);
  await assert.rejects(build({root, budgets:{deferred:0}}), /budget/);
  assert.equal(await read("index.html"), html);
  await put("pages/index.tsx", page("Plain"));
  await build({root});
  assert.ok(!(await readdir(join(root,"_site"))).includes("assets"));
});

test("browser-only bodies wait and deferred media never becomes an author prop", async t => {
  const {root,read} = await project(t, {
    "pages/index.tsx": 'import Viewer from "../Viewer.tsx";' + page('<Viewer client:only/>'),
    "Viewer.tsx": 'export default function Viewer(){"use client";return <p>{window.innerWidth}</p>}',
    "pages/media.tsx": 'import {Card} from "../Card.tsx";'+page('<Card client:media="(min-width: 700px)"/>'),
    "Card.tsx": 'export const Card=(props)=>{"use client";return <p>{Object.keys(props).length}</p>}',
  });
  await build({root});
  assert.match(await read("index.html"), /data-ralts-when="only"[^>]*><\/div>/);
  assert.match(await read("media/index.html"), /data-ralts-media="\(min-width: 700px\)"[^>]*>0<\/p>/);
});

test("invalid boundaries and conflicting routes fail without replacing a previous build", async t => {
  const {root, put, read} = await project(t, { "pages/index.tsx": interactive, "Counter.tsx":counter });
  await build({root});
  const original = await read("index.html");
  await assert.rejects(build({root,budgets:{initial:0}}), /budget/);
  await assert.rejects(build({root,base:"/../"}), /base/);
  for (const [body,error] of [
    ['<Counter client:idle client:load/>', /directive/],
    ['<Counter client:media=""/>', /media query/],
    ['<Counter value={()=>2}/>', /JSON/],
    ['<Counter value={new Date()}/>', /JSON/],
    ['<button onClick={()=>3}/> ', /use client/],
  ]) {
    await put("pages/index.tsx", 'import {Counter} from "../Counter.tsx";' + page(body));
    await assert.rejects(build({root}), error);
  }
  await put("pages/help.tsx",page("one"));
  await put("pages/help/index.tsx",page("two"));
  await assert.rejects(build({root}),/same route/);
  assert.equal(await read("index.html"), original);
});

test("a known legacy site upgrades once and cannot bypass a current ownership stamp", async t => {
  const old = JSON.stringify({ format: "mreact-static-v1", pages: [] });
  const { root, read, put } = await project(t, {
    "pages/index.tsx": page("updated"),
    "_site/mreact.json": old,
  });
  await build({ root });
  assert.equal(JSON.parse(await read("ralts.json")).format, "ralts-static-v1");
  await assert.rejects(read("mreact.json"), { code: "ENOENT" });
  await put("_site/ralts.json", JSON.stringify({ format: "unknown" }));
  await put("_site/mreact.json", old);
  await assert.rejects(build({ root }), /unknown output/);
  assert.match(await read("index.html"), /updated/);
});

test("an unrelated output directory is preserved", async t => {
  const {root, read} = await project(t, {"pages/index.tsx":page("test"),"_site/index.html":"keep me"});
  await assert.rejects(build({root}), /unknown output/);
  assert.equal(await read("index.html"), "keep me");
});
