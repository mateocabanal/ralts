# ralts benchmarks

[Findings and priorities](findings.md) · [Full report](results/report.md) · [Raw visits](results/samples.json) · [Pre-rename run](baseline.md) · [Network captures](results/network.json)

This is a separate npm project. All build tools and comparison frameworks are dev dependencies here. The application and ralts package have no dependency on this directory.

## Reproduce the run

Use Node 24.19, npm 11, Bun and an installed Google Chrome. Close other heavy workloads. Run from the ralts checkout. The last four commands replace the local results files.

```sh
bun install --frozen-lockfile
bun run build
cd benchmarks
npm ci --ignore-scripts --no-fund --no-audit
npm run check
BUILDS=3 npm run build
npm test
RUNS=7 npm run bench
npm run mount
npm run report
```

The builder replaces its own generated folders in `.work/`, generates source from [one fixture](src/fixture.ts) via [framework adapters](src/projects.ts), then invokes each production CLI in a fresh process. Inspect the generated apps there. To measure a different ralts checkout, set `RALTS_ROOT` to its absolute path after compiling it. Use the same checkout for every command. To test an individual build, use e.g. `ONLY=ralts npm run build`. Run a complete build and parity pass again before collecting a comparison.

## Matched workloads

| Route | Visible behavior |
| --- | --- |
| `/article/` | Static article with six sections, common CSS, no interactive UI |
| `/pair/` | Same article and two independent counters starting at 2 and 0 |
| `/many/` | Same article with 128 independent counter instances |
| `/mixed/` | Pair plus a below-fold range control that replays the same 4,096 accesses through a direct-mapped cache |

Each counter has its own button and output. All controls start disabled in static HTML. The simulator uses a 400 px visibility margin. The browser [checks](src/browser.ts) initial values, keyboard activation on the pair, one click per counter, every resulting value, the initially disabled slider and its exact output at 17 and 31 sets. The smoke run compares text, positions, dimensions and full-page screenshot hashes to the plain HTML control twice, once with JavaScript disabled and once with JavaScript enabled. It requires two consecutive equal screenshots per state. This checks rendered equivalence at the tested viewport. Framework wrappers and script placement differ.

The plain control and Astro native use shared event wiring. The other adaptations use their own production component model. These are the same UI and interactions implemented idiomatically. Extra framework features such as routing are part of the shipped cost even when the fixture never uses them.

| Build | Static strategy and client boundary |
| --- | --- |
| HTML + JS | Hand-written HTML and an inline minified module, with a dynamic simulator import |
| ralts | TSX, build-time pages, eager `"use client"` counters with refs and `client:visible` on the simulator |
| Astro · native | Static Astro output and a processed native script |
| Astro · Preact | [Preact integration](https://docs.astro.build/en/guides/integrations-guide/preact/) with [client directives](https://docs.astro.build/en/reference/directives-reference/) for eager counter islands and a visible simulator |
| Next.js | [App Router static export](https://nextjs.org/docs/app/guides/static-exports), server pages, client components with local React state |
| SvelteKit | [Static adapter](https://svelte.dev/docs/kit/adapter-static), prerendered pages, local state, `csr=false` for the static article |
| Nuxt | [Generated static output](https://nuxt.com/docs/4.x/getting-started/deployment) and Vue components using refs |

For Next, SvelteKit and Nuxt, the simulator wrapper mounts with the page and uses the same intersection observer to import the computation. Native preload and prefetch behavior is preserved. Trace presence is checked against the first 12 contiguous addresses in downloaded resources. Cold visits fail if the trace is never downloaded. Early fetches count toward initial transfer.

## Measurement protocol

- Three rounds of four-page site builds, rotating order. Per-build figures include production CLI process startup, compilation and export. Exclude dependency installation, fixture generation, compiling the ralts package itself and separate type checks. Shared OS caches may be warm. Some frameworks generate additional default routes.
- Serve the last successful static snapshots over loopback HTTP/1.1. [The same server](src/server.ts) applies gzip, caches compressed responses after first access, uses `no-store` for HTML and a one-day immutable cache for other assets. Count response bodies at the server, including HTML with embedded scripts, CSS, JS and data. Exclude HTTP headers, transport overhead and empty favicon responses. Fail on page errors, failed requests and HTTP or console errors. With JS disabled, Chrome can explicitly block JS preloads, which the smoke test allows.
- A new Chrome context per pair gives a cold browser cache. Navigate to a blank page and back to the same URL in that context for a warm repeat after all interactions. A single Chrome process uses a 390 × 844 CSS px viewport, 4× CPU slowdown, 80 ms emulated latency and 10/4 Mbps down/up. Each round rotates routes and implementation order. No timing screenshots.
- Initial observation ends 220 ms after load and all eager buttons are enabled. For the article the wait starts at load. FCP is first contentful paint. LCP is the last largest-contentful-paint entry observed by that cutoff. “All enabled” is measured from navigation until a mutation observer sees every eager button enabled. “Lag” is the per-visit positive gap from FCP to that point, floored at zero. It is possible to enable controls before the first paint. CDP ScriptDuration includes the measurement harness. A few milliseconds of difference can be noise.
- “Burst” spans one same-task programmatic click on every button through the last correct DOM value. It excludes painting, input scheduling and later work such as cleanup observers. It is a throughput diagnostic. No INP or field responsiveness claim follows from it. Scroll activation measures from `scrollIntoView()` to enabling the range input, before running the computation.
- Report medians and linearly interpolated quartiles. Results describe one browser and simulated connection. Real phones, cross-route navigation, long sessions, hydration of complex trees, HTTPS, CDN behavior and GitHub Pages infrastructure are outside this run. An immutable cache on unhashed files is only appropriate here because the snapshots stay frozen.

## Diagnostics and evidence

[Packaging probes](src/probes.ts) re-bundle the small eager graph once with esbuild and either serve one file or inline it. Both reuse the original HTML and receive the same parity checks. They skip the mixed route to preserve code splitting. A separate size calculation strips all ralts attributes from the original HTML and recompresses it. The stripped markup is never served.

[Mount probes](src/mount.ts) time 128 existing roots in one page with no CSS or network work. `replay` calls the normal runtime mount. `plan` substitutes a hand-written binding list for JSX reconstruction while retaining the general connector. `direct` specializes the known two-child shape, retaining prop decoding, marker checks, refs and lifecycle cleanup. Each pass checks all outputs, tears down and verifies disabled controls and first-listener removal outside the timed region. Paths rotate. This isolates hot binding cost and excludes startup, root discovery, rendering and teardown. The specializations only handle this fixture. Standalone sizes use a single minified ES module per path with the same root discovery and cleanup runtime included. Each independent module must enable and update all 128 outputs.

[Environment](results/environment.json) and [module hashes](results/inputs.json) identify the inputs. [Build samples](results/builds.json), [parity](results/parity.json), [mount samples](results/mount.json) and [distribution summaries](results/summary.json) accompany the report. [Network logs](results/network.json) record first-round body sizes, hashes, initial path lists and resource timings. Each timing tuple contains the path, resource start and end in ms, and whether the browser reported a transfer. [Every trial](results/samples.json) includes both cold and warm metrics.
