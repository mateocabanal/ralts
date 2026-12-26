# Static framework benchmark

7 cold and 7 warm visits per page and target in Chrome 159.0.8154.113 on Apple M2. CPU slowdown ×4, 80 ms emulated latency, 10 Mbps down. See the [method and caveats](../README.md) before comparing small differences.

Timings are medians in ms. Brackets give the 25th–75th percentiles. Bytes are gzip response bodies. Initial totals include the document, inline code, CSS, external scripts and data. A dash means the metric does not apply or was unavailable.

## Static article

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,267 | 2 | 236 [228–240] | 236 | — | — | 0.8 | — |
| ralts | 1,267 | 2 | 228 [222–228] | 228 | — | — | 0.1 | — |
| Astro · native | 1,271 | 2 | 232 [228–236] | 232 | — | — | 0.7 | — |
| Astro · Preact | 1,271 | 2 | 228 [220–236] | 228 | — | — | 0.5 | — |
| SvelteKit | 1,326 | 2 | 228 [224–234] | 228 | — | — | 0.1 | — |
| Next.js | 140,010 | 7 | 224 [222–228] | 224 | — | — | 31.9 | — |
| Nuxt | 64,568 | 5 | 228 [222–240] | 228 | — | — | 17.6 | — |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 840 | 0 | 0 | 840 | 112 [110–114] | — |
| ralts | 840 | 0 | 0 | 840 | 112 [106–114] | — |
| Astro · native | 844 | 0 | 0 | 844 | 116 [112–118] | — |
| Astro · Preact | 844 | 0 | 0 | 844 | 116 [112–118] | — |
| SvelteKit | 899 | 0 | 0 | 899 | 112 [106–116] | — |
| Next.js | 2,581 | 137,002 | 7,454 | 2,581 | 116 [116–118] | — |
| Nuxt | 1,249 | 62,764 | 286 | 1,249 | 108 [108–122] | — |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

## Two counters

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,463 | 2 | 232 [232–234] | 232 | 216 [213–218] | 0 | 1.9 | 0.6 [0.3–0.6] |
| ralts | 3,533 | 5 | 224 [220–232] | 224 | 222 [216–224] | 0 | 4.2 | 0.2 [0.1–0.6] |
| Astro · native | 1,464 | 2 | 240 [238–244] | 240 | 222 [218–222] | 0 | 1.7 | 0.2 [0.2–0.9] |
| Astro · Preact | 11,451 | 7 | 212 [208–216] | 228 | 398 [391–401] | 187 | 6.2 | 0.8 [0.8–1.1] |
| SvelteKit | 35,925 | 15 | 240 [222–244] | 240 | 370 [362–373] | 135 | 11 | 1.9 [1.9–2.1] |
| Next.js | 140,450 | 8 | 232 [232–238] | 232 | 412 [411–416] | 179 | 34.4 | 2.1 [2–2.6] |
| Nuxt | 64,974 | 6 | 232 [226–234] | 232 | 298 [297–301] | 68 | 18.3 | 1 [0.9–1.2] |
| ralts · single file | 3,190 | 3 | 232 [226–236] | 232 | 227 [220–228] | 0 | 4 | 0.7 [0.2–0.9] |
| ralts · inline | 3,137 | 2 | 228 [222–234] | 228 | 215 [203–221] | 0 | 4 | 0.8 [0.4–0.8] |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,036 | 0 | 211 | 1,036 | 112 [110–116] | 98 [96–101] |
| ralts | 1,035 | 2,071 | 0 | 1,035 | 112 [108–116] | 99 [98–100] |
| Astro · native | 1,037 | 0 | 202 | 1,037 | 112 [112–112] | 97 [97–105] |
| Astro · Preact | 3,092 | 7,932 | 5,052 | 3,092 | 116 [116–120] | 123 [113–123] |
| SvelteKit | 1,413 | 34,085 | 533 | 1,413 | 120 [118–124] | 140 [138–140] |
| Next.js | 2,699 | 137,324 | 7,741 | 2,699 | 112 [112–114] | 130 [130–132] |
| Nuxt | 1,309 | 63,110 | 283 | 1,309 | 116 [114–120] | 141 [141–144] |
| ralts · single file | 989 | 1,774 | 0 | 989 | 108 [108–114] | 98 [97–104] |
| ralts · inline | 2,710 | 0 | 3,616 | 2,710 | 116 [110–120] | 101 [99–106] |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

## Two counters and a deferred simulator

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,710 | 2 | 232 [230–240] | 232 | 218 [215–220] | 0 | 2.9 | 0.5 [0.3–0.7] |
| ralts | 3,921 | 5 | 232 [226–232] | 232 | 228 [223–228] | 0 | 4.3 | 0.6 [0.6–0.8] |
| Astro · native | 2,637 | 3 | 236 [234–240] | 236 | 221 [220–223] | 0 | 2.9 | 0.6 [0.5–0.9] |
| Astro · Preact | 11,732 | 7 | 212 [212–222] | 232 | 398 [392–400] | 179 | 6.9 | 0.9 [0.9–1] |
| SvelteKit | 36,442 | 15 | 240 [224–242] | 240 | 368 [362–369] | 128 | 10.7 | 2.1 [1.9–2.2] |
| Next.js | 140,916 | 8 | 240 [234–240] | 240 | 420 [417–420] | 180 | 35.8 | 2.4 [2.4–2.7] |
| Nuxt | 72,150 | 7 | 236 [232–240] | 236 | 303 [295–304] | 65 | 18.5 | 1 [0.7–1.1] |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,283 | 0 | 614 | 1,283 | 116 [108–122] | 99 [99–100] |
| ralts | 1,146 | 2,348 | 0 | 1,146 | 120 [108–122] | 101 [100–103] |
| Astro · native | 1,033 | 1,177 | 0 | 1,033 | 124 [116–124] | 106 [100–106] |
| Astro · Preact | 3,373 | 7,932 | 5,429 | 3,373 | 124 [120–124] | 111 [110–117] |
| SvelteKit | 1,501 | 34,514 | 533 | 1,501 | 116 [116–120] | 137 [136–139] |
| Next.js | 2,817 | 137,672 | 7,891 | 2,817 | 120 [120–122] | 136 [135–138] |
| Nuxt | 1,422 | 70,173 | 284 | 1,422 | 124 [120–124] | 148 [146–149] |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

### After scrolling to the simulator

| Implementation | Early trace visits | Added B | Total B | Scroll to enabled | Warm scroll to enabled |
| --- | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 0 | 6,683 | 8,393 | 103 [103–105] | 8 [3–11] |
| ralts | 0 | 6,979 | 10,900 | 104 [100–107] | 12 [12–14] |
| Astro · native | 0 | 6,671 | 9,308 | 103 [96–106] | 11 [10–13] |
| Astro · Preact | 0 | 7,043 | 18,775 | 104 [103–106] | 11 [10–12] |
| SvelteKit | 0 | 6,671 | 43,113 | 97 [97–100] | 11 [8–12] |
| Next.js | 0 | 6,817 | 147,733 | 102 [101–106] | 15 [13–15] |
| Nuxt | 7 | 0 | 72,150 | 13 [12–15] | 7 [5–16] |

## 128 counters

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,877 | 2 | 236 [236–238] | 236 | 224 [223–226] | 0 | 3 | 1.5 [1.3–1.7] |
| ralts | 4,379 | 5 | 240 [232–242] | 240 | 237 [233–238] | 0 | 8.1 | 1.9 [1.8–2.3] |
| Astro · native | 1,877 | 2 | 236 [232–242] | 236 | 220 [206–228] | 0 | 3.2 | 1.8 [1.6–2] |
| Astro · Preact | 13,884 | 7 | 220 [214–224] | 220 | 421 [415–428] | 205 | 21.6 | 4.7 [4.6–5.1] |
| SvelteKit | 37,516 | 15 | 240 [240–242] | 240 | 375 [371–381] | 132 | 13.5 | 5.5 [5–5.6] |
| Next.js | 141,324 | 8 | 240 [234–242] | 240 | 423 [422–434] | 191 | 44.8 | 9.1 [8.8–9.2] |
| Nuxt | 65,709 | 6 | 236 [230–236] | 236 | 311 [306–312] | 75 | 17.8 | 3.8 [3.7–4.2] |
| ralts · single file | 4,033 | 3 | 236 [234–240] | 236 | 235 [231–237] | 0 | 8.1 | 2.2 [2–2.3] |
| ralts · inline | 4,058 | 2 | 232 [230–240] | 232 | 234 [228–236] | 0 | 8.4 | 2.1 [1.7–2.2] |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,450 | 0 | 211 | 1,450 | 124 [120–124] | 101 [100–106] |
| ralts | 1,881 | 2,071 | 0 | 1,881 | 120 [116–124] | 101 [101–108] |
| Astro · native | 1,450 | 0 | 202 | 1,450 | 120 [118–124] | 101 [97–112] |
| Astro · Preact | 5,525 | 7,932 | 5,052 | 5,525 | 124 [122–130] | 169 [168–172] |
| SvelteKit | 1,852 | 35,237 | 533 | 1,852 | 120 [120–124] | 148 [146–149] |
| Next.js | 3,573 | 137,324 | 12,440 | 3,573 | 124 [122–124] | 166 [166–168] |
| Nuxt | 1,727 | 63,427 | 283 | 1,727 | 116 [116–120] | 158 [156–163] |
| ralts · single file | 1,832 | 1,774 | 0 | 1,832 | 116 [116–124] | 101 [100–108] |
| ralts · inline | 3,631 | 0 | 3,616 | 3,631 | 112 [112–120] | 98 [98–101] |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

## Fresh production builds

All four pages per build. Times include CLI startup. The hand-written control is generated directly and has no comparable build command.

| Implementation | Median ms | Individual runs in ms |
| --- | ---: | ---: |
| ralts | 191 | 191, 187, 191 |
| Astro · native | 439 | 675, 438, 439 |
| Astro · Preact | 605 | 677, 598, 605 |
| SvelteKit | 1,148 | 1475, 1148, 1143 |
| Next.js | 1,118 | 1520, 1118, 1083 |
| Nuxt | 1,456 | 1790, 1303, 1456 |

## Isolated counter mounts

One hot pass over 128 roots, excluding teardown, style and paint. Each path has 12 warm-ups and 60 timed passes. The counter-only alternatives are hand-written estimates.

| Path | Median ms [IQR] | Standalone JS B |
| --- | ---: | ---: |
| replay | 0.95 [0.9–1.23] | 1771 |
| plan | 0.9 [0.6–1.1] | 1087 |
| direct | 0.6 [0.2–0.8] | 976 |

## Packaging experiments

The single-file and inline rows use the same ralts output rebundled with esbuild. They are benchmark-only experiments. Both change caching and module layout. See [probes.ts](../src/probes.ts).

Deleting every data-ralts-* attribute from the original document would change the following byte counts. These are size diagnostics only. Those attributes currently carry required binding information.

| Page | Raw B saved | Gzip B saved |
| --- | ---: | ---: |
| Two counters | 232 | 70 |
| 128 counters | 14981 | 505 |

[Samples](samples.json) · [Quartiles](summary.json) · [Network log](network.json) · [Parity hashes](parity.json) · [Machine and versions](environment.json) · [Compiled module hashes](inputs.json)
