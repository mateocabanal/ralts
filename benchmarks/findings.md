# ralts performance notes

[Method and reproduction](README.md) · [Full report](results/report.md) · [Pre-rename baseline](baseline.md)

**On the two-counter page, ralts and Astro with native handlers both enabled the controls in 222 ms at the median.** Ralts transferred 2,069 more gzip bytes. A compiler that emits the bindings directly could narrow this gap.

## Loading and interaction

All implementations produced matching text, element geometry and full-page pixels with JavaScript off and on. Each row below is the median of seven cold visits to the two-counter article. The initial transfer includes HTML, CSS, embedded data and all external resources observed before interacting.

| Implementation | Initial gzip bytes | First paint | Both enabled | Script time |
| --- | ---: | ---: | ---: | ---: |
| Hand-written HTML + JS | 1,463 | 232 ms | 216 ms | 1.9 ms |
| Astro · native | 1,464 | 240 ms | 222 ms | 1.7 ms |
| **ralts** | **3,533** | **224 ms** | **222 ms** | **4.2 ms** |
| Astro · Preact | 11,451 | 212 ms | 398 ms | 6.2 ms |
| SvelteKit | 35,925 | 240 ms | 370 ms | 11 ms |
| Nuxt | 64,974 | 232 ms | 298 ms | 18.3 ms |
| Next.js | 140,450 | 232 ms | 412 ms | 34.4 ms |

The static article and the plain HTML reference each needed 1,267 bytes and zero JavaScript. At 128 counters, ralts used 8.1 ms of initial script time against Astro native's 3.2 ms. Updating all 128 outputs took 1.9 ms against 1.8 ms. Setup is a better optimization target than click handling on this workload.

## What to try next

1. **Generate a binding list for fixed trees.** The [counter experiment](src/mount.ts) measured 1,771 B gzip for a standalone module using the normal binder, 1,087 B for a hand-written binding list and 976 B with direct child access. Reusing the connector captures 684 B of the 795 B potential saving and preserves general validation. The effect on complex pages still needs testing. These are isolated experiments.
2. **Combine very small eager graphs selectively.** [Rebundling](src/probes.ts) the pair as one external file took the cold transfer from 3,533 B to 3,190 B and requests from five to three. Readiness stayed within a few milliseconds. An inline module saved another 53 B cold but increased repeat transfer from 989 B to 2,710 B. Check cross-route sharing before changing defaults.
3. **Preserve visibility-based loading.** The simulator added 6,979 B on scroll and enabled in 104 ms cold or 12 ms warm. Nuxt prefetched the trace on all seven cold visits and took 13 ms after scrolling. Earlier transfer may be appropriate for high-use features. It spends bytes even when the reader leaves the control untouched.

## Reading the evidence

The run used local Chrome on an Apple M2 at 4× CPU slowdown, 80 ms simulated latency and 10 Mbps down. The [report](results/report.md) includes quartiles, warm visits, three fresh production builds and packaging variants. [Raw visits](results/samples.json) cover 448 timed navigations. The [network captures](results/network.json) and [parity hashes](results/parity.json) make the fixture checks auditable.

The click burst measures changes to DOM values and excludes painting. First paint can occur after listeners are active. Small differences can come from scheduling and cache effects. Treat the measurements as local evidence for these fixtures. The [older run](baseline.md) retains its original identifiers and measurements. It used shorter internal marker names, so the HTML and JavaScript byte counts differ.
