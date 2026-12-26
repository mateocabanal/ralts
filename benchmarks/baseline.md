# Pre-rename benchmark

This historical run used the original mreact name. The [current results](results/report.md) use ralts. The original measurements and module hashes are preserved in [baseline](baseline/).

**Keep static rendering and explicit updates. Prototype compiler-generated bindings for fixed TSX shapes first.** At two counters mreact enabled the controls by first paint in every cold visit. It still delivered 2,061 more compressed bytes than Astro with native DOM handlers. The largest measured opportunity on this page is reducing the code needed to reconstruct bindings.

[Full distributions](baseline/report.md) · [Method and reproduction](README.md) · [Raw visits](baseline/samples.json)

## What a reader experiences

On the article, hand-written HTML and mreact transferred exactly 1,267 B including the common stylesheet. Astro transferred 1,271 B. All three shipped zero JavaScript. First paint across **all** static builds fell between 236 and 240 ms at the median, even as Next.js transferred 140,008 B. First paint alone conceals most of the difference.

On the two-counter article, initial cost and button readiness diverged. “Lag” measures how long after first contentful paint someone can see content while buttons remain disabled. It is calculated per visit before aggregation.

| Implementation | Gzip B | FCP | Both enabled | Lag | Script time |
| --- | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,463 | 236 ms | 193 ms | 0 ms | 1.8 ms |
| Astro · native | 1,464 | 240 ms | 226 ms | 0 ms | 1.8 ms |
| **mreact** | **3,525** | **240 ms** | **228 ms** | **0 ms** | **4.6 ms** |
| Astro · Preact | 11,451 | 224 ms | 416 ms | 192 ms | 7.2 ms |
| SvelteKit | 35,925 | 240 ms | 383 ms | 142 ms | 10.9 ms |
| Nuxt | 64,974 | 236 ms | 303 ms | 67 ms | 17.7 ms |
| Next.js | 140,448 | 240 ms | 421 ms | 181 ms | 36.4 ms |

At 128 counters the comparison with Astro native becomes more useful. mreact took 8.4 ms of initial script time against 2.8 ms, enabled the page in 240 ms against 228 ms and painted in 248 ms against 240 ms. Clicking all 128 buttons and observing all updated values took 1.9 ms against 1.6 ms. The direct updates look competitive. More of the gap lies in setup. The click burst excludes paint and later asynchronous work.

The four-page mreact production build had a 198 ms median across three fresh processes. The next shortest was Astro native at 471 ms. Test larger sites before prioritizing build optimization on these results.

## Priority 1 — Compile simple bindings

[The binder](../src/runtime/bind.ts) runs the component to rebuild a tree, [collects bindings](../src/runtime/tree.ts) and scans for matching markers on every root. A hand-written specialization estimates what the compiler could save. Each variant preserves decoded props, independent counter state, refs, event wiring and cleanup. A separate one-file build of each path includes root discovery and lifecycle management.

| Same component | Standalone JS gzip | Hot mount of 128 roots |
| --- | ---: | ---: |
| Existing replay | 1,768 B | 1.10 ms |
| Generated binding list, general connector | 1,084 B | 0.80 ms |
| Direct child access and binding | 974 B | 0.70 ms |

The binding list captures 684 B of the 794 B potential reduction. **Start with the list.** Reusing the connector retains its validation and cleanup behavior. The extra 110 B from direct child access buys little here. The timings overlap and measure hot code, so use the size reduction as the stronger evidence. A page that also includes dynamic components could still need the full runtime. The savings depend on tree shaking.

Restrict the prototype to statically known native element shapes. Keep the normal path for conditional trees, component helpers with unknown output and dynamic spreads. Test mixed pages, mismatched markers, ref lifetimes and removal during activation before adopting it. Repeat the cold and warm benchmarks against a compiler build. [The experiment](src/mount.ts) is fixture-specific and has no effect on the current compiler.

## Priority 2 — Consolidate tiny eager graphs selectively

The two counters currently require three external scripts, including a tiny entry. In the [captured visit](baseline/network.json), all three started at 98–99 ms alongside CSS and finished by 192 ms. The preloads already overlap the downloads.

| Two counters | Requests | Cold B | Repeat B | Enabled |
| --- | ---: | ---: | ---: | ---: |
| Current graph | 5 | 3,525 | 1,031 | 228 ms |
| One external module | 3 | 3,186 | 988 | 230 ms |
| Inline module | 2 | 3,133 | 2,706 | 227 ms |

One file saved 339 B and two requests. There is no clear readiness gain on this connection. Inlining saved just 53 more bytes on first load and cost 1,718 B on a repeat. Test an option in [the linker](../src/compiler/browser.ts) to merge tiny eager graphs while preserving deferred imports. Measure cross-route cache reuse before changing defaults. A single-file benchmark of one route gives no credit for shared chunks reused on another page.

## Priority 3 — Preserve on-demand loading and measure metadata at scale

On the mixed page mreact transferred 3,914 B initially. Scrolling triggered one 6,979 B download and the simulator enabled in 104 ms, close to the 103 ms plain control. The warm median was 11 ms. Nuxt reached 10 ms on cold scroll because the generated page prefetched the trace on all seven visits. This trades initial transfer for faster activation. Keep visibility-based loading by default and test earlier prefetch only where most readers reach a control.

At 128 counters, removing every `data-mr-*` marker would strip 13,445 raw bytes but only 471 gzip bytes. At two counters the difference is 67 gzip bytes. These calculations use nonfunctional stripped markup. If larger real pages show parsing pressure, try shared descriptors for repeated component shapes and compare DOM memory, parse time and compressed bytes.

## Scope

This local run includes 448 timed navigations across 32 combinations, with seven cold and seven warm samples each. Separately, every combination matched the reference pixels and selected element geometry with JavaScript off and on. The viewport is phone-sized Chrome running on an Apple M2 with emulated CPU and network constraints. These are small static pages. Router features, wider application workloads, real devices and production hosting could shift the results. All optimization probes are isolated from mreact itself.
