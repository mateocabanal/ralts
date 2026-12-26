// Every adapter consumes these exact inputs. HTML wrappers owned by frameworks
// can differ. The browser suite checks text, geometry and rendered pixels.
export const cases = { article: 0, pair: 2, mixed: 2, many: 128 } as const;
export type Case = keyof typeof cases;
export const routes = Object.keys(cases) as Case[];
export const starts = (route: Case) =>
  Array.from({ length: cases[route] }, (_, i) => (i === 0 ? 2 : i === 1 ? 0 : (i * 37) % 113));
export const stylesheet = '<link rel="stylesheet" href="/bench.css"/>';
export const title = "How cache lines travel";
export const head =
  '<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>' +
  title +
  "</title>" +
  stylesheet;
export const css = `*{box-sizing:border-box}html{background:#faf9f5;color:#192b31;font:17px/1.55 system-ui,sans-serif}body{margin:0}
main{max-width:650px;margin:auto;padding:30px 20px 92px}small{color:#006356;letter-spacing:.14em;font-size:12px;font-weight:600}
h1{font-size:38px;line-height:1.08;letter-spacing:-.04em;margin:12px 0 16px}h2{font-size:22px;margin:26px 0 8px}
p{margin:8px 0 18px}section,aside{display:flex;align-items:center;gap:18px;border-bottom:1px solid #a2b6b2;padding:10px 0}
button,input,output{font:16px/1.5 monospace}button{color:white;background:#046459;border:0;padding:9px 14px;border-radius:5px}
button:disabled,input:disabled{opacity:.65}output{min-width:3em}label{display:grid;gap:5px}input{width:160px}`;
const prefix =
  "<small>MEMORY SYSTEMS</small><h1>" +
  title +
  "</h1><p>Each step advances one 64-byte line. Compare two starting offsets, then follow the address through the cache.</p>";
const paragraphs = [
  "Reading two adjacent words can cost one line fill. Whether the second load hits depends on which other addresses the processor visits before it comes back.",
  "For a direct mapped cache, each memory block has one possible home. If a second block chooses the same index, it evicts the first even when most sets are empty.",
  "A stride equal to the total cache size repeatedly picks the same set. Adding a single line to that stride rotates the index and spreads accesses across sets.",
  "A sequential walk gives a prefetcher a regular pattern. Pointer chasing introduces a dependency between requests and makes the next address harder to anticipate.",
  "Counting misses alone cannot predict the elapsed time. Independent requests can overlap, while a chain of dependent loads pays more of their latency.",
  "A working set that fits can still thrash when addresses collide. Compare the same trace at multiple capacities and keep the order of references fixed.",
];
const body = paragraphs
  .map(
    (_, i) =>
      "<h2>Pass " + (i + 1) + "</h2><p>" + paragraphs[i] + "</p><p>" + paragraphs[(i + 2) % 6] + "</p>",
  )
  .join("");
export function main(route: Case, counters: string, inspector: string) {
  return (
    "<main>" +
    prefix +
    counters +
    body +
    (route === "mixed" ? "<h2>Replay the trace</h2>" + inspector : "") +
    "</main>"
  );
}
export const counterHTML = (n: number) =>
  "<section><button disabled>+64 bytes</button><output>" + n + "</output></section>";
export const inspectorHTML =
  '<aside><label>Cache sets<input disabled type="range" min="1" max="64" value="16"/></label><output>—</output></aside>';
export function reference(route: Case) {
  return main(route, starts(route).map(counterHTML).join(""), inspectorHTML);
}

// A deterministic, nontrivial lazy payload is used for actual computation.
// The same trace and direct-mapped simulator are bundled by all seven builds.
let seed = 731;
const trace = Array.from(
  { length: 4096 },
  () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 23,
);
export function misses(sets: number) {
  const tags = new Int32Array(sets).fill(-1);
  let n = 0;
  for (const block of trace) {
    const index = block % sets;
    if (tags[index] !== block) {
      tags[index] = block;
      n++;
    }
  }
  return n;
}
export const sim = "const trace=" + JSON.stringify(trace) + ";export " + misses.toString();
export const traceMarker = trace.slice(0, 12).join(",");
export const watch = `export function watch(root, done) {
  const observer = new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      observer.disconnect();
      import('./sim.js').then(module=>done(module.misses));
    }
  },{rootMargin:"400px"});
  observer.observe(root);
  return ()=>observer.disconnect();
}`;

export function wiring(route: Case) {
  if (!cases[route]) return "";
  return (
    `for (const section of document.querySelectorAll("main section")) {
    const b = section.querySelector("button"), out=section.querySelector("output");
    let n=Number(out.value);
    b.addEventListener("click",()=>{out.value=String(++n)});
    b.disabled=false;
  }` +
    (route === "mixed"
      ? watch.replace("export ", "") +
        `
  const input=document.querySelector('aside input'), result=document.querySelector("aside output");
  watch(document.querySelector('aside'),misses=>{
    input.addEventListener("input",()=>{result.value=String(misses(+input.value))});
    input.disabled=false;
  });`
      : "")
  );
}
