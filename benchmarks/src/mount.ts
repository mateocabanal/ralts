// Isolate the cost of client component replay. These specializations only fit
// the counter fixture. Neither is a proposed public API or a compiler change.
import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { framework, output, folder, write } from "./projects.ts";
import { cpu, viewport } from "./browser.ts";

import { gzipSync } from "node:zlib";
function compile(entry: string) {
  return buildSync({
    stdin: {
      resolveDir: folder("ralts"),
      contents: `
    import Counter from "./Counter.tsx";
    import { mount, props, connect } from "runtime/bind.js";
    import { instance, useUnmount } from "runtime/lifecycle.js";
    import { ref, bindRef } from "runtime/ref.js";
    function replay(root){ return mount(root,Counter) }
    function plan(root){
      return instance(()=>{
        const out=ref();
        let n=props(root).start;
        connect(root,[
          {tag:"button",events:[["click",()=>{out.current.value=String(++n)}]],enable:true},
          {tag:"output",events:[],ref:out,enable:false}
        ]);
      });
    }
    function direct(root){
      return instance(()=>{
        const out=ref();
        let n=props(root).start;
        const button=root.firstElementChild, output=button.nextElementSibling;
        if(button.localName!=="button"||button.getAttribute("data-ralts-bind")!=="0"||
          output.localName!=="output"||output.getAttribute("data-ralts-bind")!=="1"||output.nextElementSibling)
          throw Error("Counter shape changed");
        const click=()=>{out.current.value=String(++n)};
        button.addEventListener("click",click);
        useUnmount(()=>button.removeEventListener("click",click));
        button.removeAttribute("disabled");
        useUnmount(()=>button.setAttribute("disabled",""));
        useUnmount(bindRef(out,output));
      });
    }
    ${entry}
  `,
    },
    alias: {
      "ralts/jsx-runtime": join(framework, "dist/jsx-runtime.js"),
      ralts: join(framework, "dist/index.js"),
      runtime: join(framework, "dist/runtime"),
    },
    jsx: "automatic",
    jsxImportSource: "ralts",
    bundle: true,
    platform: "browser",
    minify: true,
    write: false,
    format: "esm",
  }).outputFiles[0].text;
}
const bundle = compile("window.benchMount = {replay,plan,direct};");
const doc = readFileSync(join(output("ralts"), "many/index.html"), "utf8");
const main = doc.match(/<main>.*<\/main>/s)?.[0];
if (!main) throw Error("No counter fixture");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.setContent("<!doctype html>" + main);
  await page.addScriptTag({ content: bundle });
  const times = await page.evaluate(() => {
    const targets = [...document.querySelectorAll<HTMLElement>("[data-ralts-root]")];
    if (targets.length !== 128) throw Error("Unexpected counter count");
    const modes = (window as any).benchMount as Record<string, (el: HTMLElement) => () => void>;
    const names = Object.keys(modes);
    const data: Record<string, number[]> = Object.fromEntries(names.map((name) => [name, []]));
    for (let i = 0; i < 72; i++) {
      for (let j = 0; j < names.length; j++) {
        const key = names[(i + j) % names.length];
        const start = performance.now();
        const cleanup = targets.map(modes[key]);
        const ms = performance.now() - start;
        if (i >= 12) data[key].push(ms);
        for (const target of targets) {
          const button = target.querySelector("button")!;
          const out = target.querySelector("output")!;
          const n = Number(out.value);
          button.click();
          if (button.disabled || Number(out.value) !== n + 1) throw Error(key + " failed to bind");
          out.value = String(n);
        }
        for (const release of cleanup) release();
        if (document.querySelector("button:enabled")) throw Error(key + " failed to disable");
        const first = targets[0].querySelector("output")!,
          initial = first.value;
        targets[0].querySelector("button")!.dispatchEvent(new Event("click"));
        if (first.value !== initial) throw Error(key + " leaked a listener");
      }
    }
    return data;
  });
  const sizes: Record<string, number> = {};
  const id = main.match(/data-ralts-root="([^"]+)"/)?.[1];
  if (!id) throw Error("Missing counter id");
  for (const key of Object.keys(times)) {
    const entry = compile('import {start} from "runtime/start.js";start("' + id + '",' + key + ");");
    const isolated = await browser.newPage();
    await isolated.setContent("<!doctype html>" + main);
    await isolated.addScriptTag({ content: entry, type: "module" });
    await isolated.waitForFunction(() => document.querySelectorAll("button:enabled").length === 128, null, {
      timeout: 3000,
    });
    await isolated.evaluate(() => {
      for (const section of document.querySelectorAll("section")) {
        const out = section.querySelector("output")!;
        const n = Number(out.value);
        section.querySelector("button")!.click();
        if (Number(out.value) !== n + 1) throw Error("Broken isolated bundle");
      }
    });
    await isolated.close();
    sizes[key] = gzipSync(entry).length;
  }
  write(
    "results/mount.json",
    JSON.stringify({ cpu, chrome: browser.version(), times, sizes }, null, 2) + "\n",
  );
  for (const [name, s] of Object.entries(times))
    console.log(name, s.sort((a, b) => a - b)[Math.floor(s.length / 2)]);
} finally {
  await browser.close();
}
