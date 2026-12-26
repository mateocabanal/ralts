import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { resolve, extname, join } from "node:path";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { build } from "ralts/build";

const { chromium } = await import(process.env.RALTS_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ channel: "chrome" });
const scratch = await mkdtemp(join(tmpdir(), "ralts-browser-"));
const site = resolve("examples/site/_site");
const types = { ".html":"text/html", ".css":"text/css", ".js":"text/javascript" };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/favicon.ico") return res.writeHead(204).end();
    const nested = path.startsWith("/test/");
    const file = (nested ? path.slice(6) : path.slice(1)) + (path.endsWith("/") ? "index.html" : "");
    if (!/^[\w./-]+$/.test(file) || file.includes("..") || !types[extname(file)]) throw Error();
    const data = await readFile(join(nested ? join(scratch, "_site") : site, file));
    res.writeHead(200, { "Content-Type": types[extname(file)], "Content-Encoding": "gzip", "Cache-Control": "no-store" });
    res.end(gzipSync(data));
  } catch { res.writeHead(404).end(); }
});

try {
  await mkdir(join(scratch,"pages"));
  await writeFile(join(scratch,"pages/index.tsx"), `
    import {ref, useMount} from "ralts";
    export function Demo() {
      "use client";
      const n = ref();
      useMount(() => () => { document.body.dataset.cleaned = "yes" });
      return <div><button onClick={() => n.current.value = "clicked"}>step</button><output ref={n}>start</output></div>;
    }
    export function Browser(){
      "use client";
      return <p>{window.innerWidth}</p>
    }
    export default function Page() {
      return <html><head/><body>
        <Demo client:load/><Demo client:idle/><Demo client:media="(min-width: 700px)"/>
        <Browser client:only/><div style="height:2000px"></div><Demo client:visible/>
      </body></html>
    }`);
  await build({ root:scratch, base:"/test/" });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const plain = await browser.newPage({ javaScriptEnabled:false });
  await plain.goto(url + "/cache/");
  assert.deepEqual(await plain.locator("output").allTextContents(), ["2","0","3"]);
  assert.equal(await plain.locator("button:enabled").count(), 0);
  await plain.close();

  const page = await browser.newPage({ viewport: {width:390, height:844} });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", res => { if (!res.ok()) errors.push(res.url()); });
  const bytes = () => page.evaluate(() => performance.getEntriesByType("resource")
    .filter(e => e.name.endsWith(".js")).reduce((n,e) => n + e.encodedBodySize,0));
  await page.goto(url);
  assert.equal(await bytes(),0);
  await page.locator("a").click();
  await page.locator("[data-ralts-activate]").waitFor();
  const report = JSON.parse(await readFile(join(site,"ralts.json"), "utf8")).pages.find(p => p.route === "/cache/");
  const controls = page.locator("section button");
  await controls.first().click();
  await controls.nth(1).press("Enter");
  assert.deepEqual(await page.locator("output").allTextContents(), ["3","1","3"]);
  assert.equal(await bytes(), report.initial);
  assert.ok(await page.locator("input").isDisabled());
  await page.locator("[data-ralts-activate]").press("Enter");
  await page.locator("input:enabled").fill("320");
  assert.equal(await page.locator("output").last().textContent(), "5");
  assert.equal(await bytes(), report.total);
  console.log("Chrome", browser.version(), "verified HTML without JS, independent counters, keyboard activation, effects and gzip transfer sizes", report);

  await page.goto(url + "/test/");
  const root = mode => page.locator('[data-ralts-when="' + mode + '"]');
  await root("only").locator("p").waitFor();
  assert.equal(await root("only").textContent(), "390");
  assert.ok(await root("media").locator("button").isDisabled());
  assert.ok(await root("visible").locator("button").isDisabled());
  await root("idle").locator("button:enabled").click();
  assert.equal(await root("idle").locator("output").textContent(), "clicked");
  await page.setViewportSize({width:900,height:844});
  await root("media").locator("button:enabled").click();
  await root("visible").scrollIntoViewIfNeeded();
  await root("visible").locator("button:enabled").click();
  assert.equal(await root("visible").locator("output").textContent(), "clicked");
  await root("idle").evaluate(el => el.remove());
  await page.waitForFunction(() => document.body.dataset.cleaned === "yes");
  assert.deepEqual(errors, []);
  console.log("Verified a project subpath, all six activation modes and disposal.");
} finally {
  await browser.close();
  server.close();
  await rm(scratch, {recursive:true, force:true});
}
