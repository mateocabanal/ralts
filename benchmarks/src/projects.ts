import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { transformSync } from "esbuild";
import {
  routes,
  main,
  head,
  title,
  starts,
  css,
  sim,
  watch,
  wiring,
  reference,
  type Case,
} from "./fixture.ts";

export const projects = ["vanilla", "ralts", "astro", "preact", "svelte", "next", "nuxt"] as const;
export type Project = (typeof projects)[number];
export const labels: Record<Project, string> = {
  vanilla: "HTML + JS",
  ralts: "ralts",
  astro: "Astro · native",
  preact: "Astro · Preact",
  svelte: "SvelteKit",
  next: "Next.js",
  nuxt: "Nuxt",
};
export const work = join(process.cwd(), ".work");
export const folder = (p: Project) => join(work, p);
const siteDirs = {
  vanilla: "dist",
  ralts: "_site",
  astro: "dist",
  preact: "dist",
  svelte: "build",
  next: "out",
  nuxt: ".output/public",
};
export const output = (p: Project) => join(folder(p), siteDirs[p]);
export const framework = process.env.RALTS_ROOT || join(process.cwd(), "..");
export const write = (path: string, contents: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents);
};
const markup = (route: Case, counter: (n: number) => string, inspector = "<Inspector/>") =>
  main(route, starts(route).map(counter).join(""), inspector);
const jsxHead = head.replace("charset=", "charSet=");
const documentJSX = (body: string) =>
  '<html lang="en"><head>' + jsxHead + "</head><body>" + body + "</body></html>";
const imports = (route: Case, ext: string, dir: string) =>
  (starts(route).length ? 'import Counter from "' + dir + "Counter" + ext + '";' : "") +
  (route === "mixed" ? 'import Inspector from "' + dir + "Inspector" + ext + '";' : "");
const view = (route: Case) => markup(route, (n) => "<Counter start={" + n + "}/>");
const raltsCounter = `import {ref} from 'ralts';
export default function Counter({start}:{start:number}){
  "use client";
  const out=ref<HTMLOutputElement>();
  let n=start;
  return <section><button onClick={()=>{out.current.value=String(++n)}}>+64 bytes</button><output ref={out}>{start}</output></section>
}`;
const raltsInspector = `import {ref} from 'ralts';
import {misses} from './sim.js';
export default function Inspector(){
  "use client";
  const out=ref<HTMLOutputElement>();
  return <aside><label>Cache sets<input type="range" min="1" max="64" value={16} onInput={e=>{out.current.value=String(misses(+e.currentTarget.value))}}/></label><output ref={out}>—</output></aside>
}`;
function reactCounter(preact: boolean) {
  return `"use client";
    import {useState,useLayoutEffect} from '${preact ? "preact/hooks" : "react"}';
    export default function Counter({start}){
      const [n,set]=useState(start),[ready,enable]=useState(false);
      useLayoutEffect(()=>enable(true),[]);
      return <section><button disabled={!ready} onClick={()=>set(v=>v+1)}>+64 bytes</button><output>{n}</output></section>
    }`;
}
function reactInspector(preact: boolean) {
  return `"use client";
    import {useRef,useState,useLayoutEffect} from '${preact ? "preact/hooks" : "react"}';
    ${preact ? "import {misses} from './sim.js'" : "import {watch} from './watch.js'"}
    export default function Inspector(){
      const el=useRef(null),[v,set]=useState("—"),[ready,enable]=useState(false),fn=useRef(null);
      useLayoutEffect(()=>${preact ? "{fn.current=misses;enable(true)}" : "watch(el.current,f=>{fn.current=f;enable(true)})"},[]);
      return <aside ref={el}><label>Cache sets<input disabled={!ready} type="range" min="1" max="64" defaultValue={16} onInput={e=>set(fn.current(+e.currentTarget.value))}/></label><output>{v}</output></aside>
    }`;
}
export function generate(p: Project) {
  const put = (path: string, data: string) => write(join(folder(p), path), data);
  put("package.json", JSON.stringify({ name: "fixture-" + p, private: true, type: "module" }));
  put((p === "vanilla" ? "dist" : p === "svelte" ? "static" : "public") + "/bench.css", css);
  if (p === "vanilla") {
    put("dist/sim.js", transformSync(sim, { minify: true, format: "esm" }).code);
    for (const route of routes) {
      const script = wiring(route).replace("./sim.js", "/sim.js");
      put(
        "dist/" + route + "/index.html",
        '<!doctype html><html lang="en"><head>' +
          head +
          "</head><body>" +
          reference(route) +
          (script
            ? '<script type="module">' +
              transformSync(script, { minify: true, format: "esm" }).code +
              "</script>"
            : "") +
          "</body></html>",
      );
    }
    return;
  }
  const dir = p === "svelte" ? "src/lib/" : p === "nuxt" ? "app/lib/" : p === "preact" ? "src/" : "";
  put(dir + "sim.js", sim);
  if (["nuxt", "svelte", "next"].includes(p)) put(dir + "watch.js", watch);
  if (p === "ralts") {
    put("Counter.tsx", raltsCounter);
    put("Inspector.tsx", raltsInspector);
    for (const r of routes)
      put(
        "pages/" + r + ".tsx",
        imports(r, ".tsx", "../") +
          "export default function Page(){return " +
          documentJSX(
            markup(r, (n) => "<Counter start={" + n + "}/>", "<Inspector client:visible/>"),
          ).replace("charSet=", "charset=") +
          "}",
      );
  }
  if (p === "astro" || p === "preact") {
    const a = p === "preact";
    put(
      "astro.config.mjs",
      a
        ? 'import preact from "@astrojs/preact"; export default {integrations:[preact()]}'
        : "export default {}",
    );
    if (a) {
      put("src/Counter.jsx", reactCounter(true));
      put("src/Inspector.jsx", reactInspector(true));
      put(
        "tsconfig.json",
        JSON.stringify({ compilerOptions: { jsx: "react-jsx", jsxImportSource: "preact" } }),
      );
    }
    for (const r of routes) {
      const script = wiring(r).replace("./sim.js", "../../sim.js");
      const body = a
        ? markup(
            r,
            (n) => "<Counter start={" + n + "} client:load/>",
            '<Inspector client:visible={{rootMargin:"400px"}}/>',
          )
        : reference(r);
      put(
        "src/pages/" + r + ".astro",
        (a ? "---\n" + imports(r, ".jsx", "../") + "\n---\n" : "") +
          '<!doctype html><html lang="en"><head>' +
          head +
          "</head><body>" +
          body +
          (!a && script ? "<script>" + script + "</script>" : "") +
          "</body></html>",
      );
    }
  }
  if (p === "next") {
    put(
      "next.config.mjs",
      `import {resolve} from "node:path";
    export default {output:"export",trailingSlash:true,devIndicators:false,turbopack:{root:resolve("../..")}}`,
    );
    put(
      "app/layout.jsx",
      "export default function Layout({children}) {return " + documentJSX("{children}") + "}",
    );
    put("Counter.jsx", reactCounter(false));
    put("Inspector.jsx", reactInspector(false));
    for (const r of routes)
      put(
        "app/" + r + "/page.jsx",
        imports(r, ".jsx", "../../") + "export default function Page(){return " + view(r) + "}",
      );
  }
  if (p === "svelte") {
    put(
      "vite.config.js",
      `import adapter from '@sveltejs/adapter-static';import {sveltekit} from '@sveltejs/kit/vite';export default {plugins:[sveltekit({adapter:adapter()})]};`,
    );
    put(
      "src/app.html",
      '<!doctype html><html lang="en"><head>' +
        head +
        '%sveltekit.head%</head><body><div style="display:contents">%sveltekit.body%</div></body></html>',
    );
    put("src/routes/+layout.js", 'export const prerender=true;export const trailingSlash="always";');
    put("src/routes/article/+page.js", "export const csr=false;");
    put(
      "src/lib/Counter.svelte",
      `<script>
      import {onMount} from "svelte";
      let {start}=$props();let n=$state(start), ready=$state(false);
      onMount(()=>{ready=true});
    </script><section><button disabled={!ready} onclick={()=>n++}>+64 bytes</button><output>{n}</output></section>`,
    );
    put(
      "src/lib/Inspector.svelte",
      `<script>
      import {onMount} from "svelte";import {watch} from "./watch.js";
      let el,fn=$state(),v=$state("—");
      onMount(()=>watch(el,f=>{fn=f}));
    </script><aside bind:this={el}><label>Cache sets<input type="range" min="1" max="64" value="16" disabled={!fn} oninput={e=>v=fn(+e.currentTarget.value)}/></label><output>{v}</output></aside>`,
    );
    for (const r of routes)
      put(
        "src/routes/" + r + "/+page.svelte",
        "<script>" + imports(r, ".svelte", "../../lib/") + "</script>" + view(r),
      );
  }
  if (p === "nuxt") {
    put(
      "nuxt.config.ts",
      `export default defineNuxtConfig({devtools:{enabled:false},telemetry:false,
      compatibilityDate:"2026-01-01",app:{head:{title:"${title}",htmlAttrs:{lang:"en"},link:[{rel:"stylesheet",href:"/bench.css"}]}},
      nitro:{prerender:{routes:${JSON.stringify(routes.map((r) => "/" + r + "/"))},crawlLinks:false}}})`,
    );
    put("app/app.vue", "<template><NuxtPage/></template>");
    put(
      "app/lib/Counter.vue",
      `<script setup>
      const props=defineProps({start:Number}),n=ref(props.start),ready=ref(false)
      onMounted(()=>{ready.value=true})
    </script><template><section><button :disabled="!ready" @click="n++">+64 bytes</button><output>{{n}}</output></section></template>`,
    );
    put(
      "app/lib/Inspector.vue",
      `<script setup>
      import {watch as observe} from "./watch.js"
      const el=ref(null),fn=shallowRef(null),v=ref("—")
      let stop
      onMounted(()=>{stop=observe(el.value,f=>{fn.value=f})})
      onUnmounted(()=>stop?.())
    </script><template><aside ref="el"><label>Cache sets<input type="range" min="1" max="64" value="16" :disabled="!fn" @input="e=>v=fn(+e.target.value)"/></label><output>{{v}}</output></aside></template>`,
    );
    for (const r of routes)
      put(
        "app/pages/" + r + ".vue",
        "<script setup>" +
          imports(r, ".vue", "../lib/") +
          "</script><template>" +
          markup(r, (n) => '<Counter :start="' + n + '"/>') +
          "</template>",
      );
  }
}
