# Static framework benchmark

7 cold and 7 warm visits per page and target in Chrome 159.0.8154.113 on Apple M2. CPU slowdown ×4, 80 ms emulated latency, 10 Mbps down. See the [method and caveats](../README.md) before comparing small differences.

Timings are medians in ms. Brackets give the 25th–75th percentiles. Bytes are gzip response bodies. Initial totals include the document, inline code, CSS, external scripts and data. A dash means the metric does not apply or was unavailable.

## Static article

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,267 | 2 | 240 [240–240] | 240 | — | — | 0.5 | — |
| mreact | 1,267 | 2 | 236 [234–240] | 236 | — | — | 0.5 | — |
| Astro · native | 1,271 | 2 | 236 [230–240] | 236 | — | — | 0.5 | — |
| Astro · Preact | 1,271 | 2 | 240 [236–240] | 240 | — | — | 0.5 | — |
| SvelteKit | 1,326 | 2 | 240 [236–244] | 240 | — | — | 0.5 | — |
| Next.js | 140,008 | 7 | 236 [234–240] | 236 | — | — | 32.7 | — |
| Nuxt | 64,568 | 5 | 236 [236–240] | 236 | — | — | 18.4 | — |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 840 | 0 | 0 | 840 | 116 [112–120] | — |
| mreact | 840 | 0 | 0 | 840 | 112 [110–118] | — |
| Astro · native | 844 | 0 | 0 | 844 | 120 [118–122] | — |
| Astro · Preact | 844 | 0 | 0 | 844 | 112 [112–114] | — |
| SvelteKit | 899 | 0 | 0 | 899 | 116 [116–118] | — |
| Next.js | 2,579 | 137,002 | 7,454 | 2,579 | 120 [120–124] | — |
| Nuxt | 1,249 | 62,764 | 286 | 1,249 | 116 [116–118] | — |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

## Two counters

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,463 | 2 | 236 [232–240] | 236 | 193 [191–208] | 0 | 1.8 | 0.5 [0.2–0.9] |
| mreact | 3,525 | 5 | 240 [238–242] | 240 | 228 [226–230] | 0 | 4.6 | 0.7 [0.4–0.8] |
| Astro · native | 1,464 | 2 | 240 [238–242] | 240 | 226 [210–228] | 0 | 1.8 | 0.5 [0.4–0.9] |
| Astro · Preact | 11,451 | 7 | 224 [220–230] | 240 | 416 [412–419] | 192 | 7.2 | 1 [0.8–1.2] |
| SvelteKit | 35,925 | 15 | 240 [236–244] | 240 | 383 [380–385] | 142 | 10.9 | 2.2 [2.1–2.4] |
| Next.js | 140,448 | 8 | 240 [236–240] | 240 | 421 [419–425] | 181 | 36.4 | 2.3 [2.2–2.4] |
| Nuxt | 64,974 | 6 | 236 [236–240] | 236 | 303 [303–309] | 67 | 17.7 | 1.1 [1–1.2] |
| mreact · single file | 3,186 | 3 | 240 [234–240] | 240 | 230 [229–231] | 0 | 4.6 | 0.6 [0.2–0.9] |
| mreact · inline | 3,133 | 2 | 236 [234–242] | 236 | 227 [209–229] | 0 | 4.6 | 0.8 [0.7–0.8] |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,036 | 0 | 211 | 1,036 | 116 [116–118] | 107 [105–108] |
| mreact | 1,031 | 2,067 | 0 | 1,031 | 116 [114–122] | 110 [108–110] |
| Astro · native | 1,037 | 0 | 202 | 1,037 | 116 [112–116] | 106 [100–108] |
| Astro · Preact | 3,092 | 7,932 | 5,052 | 3,092 | 124 [116–128] | 114 [113–116] |
| SvelteKit | 1,413 | 34,085 | 533 | 1,413 | 120 [120–124] | 143 [142–145] |
| Next.js | 2,697 | 137,324 | 7,741 | 2,697 | 120 [116–138] | 140 [138–143] |
| Nuxt | 1,309 | 63,110 | 283 | 1,309 | 112 [112–122] | 151 [150–153] |
| mreact · single file | 988 | 1,771 | 0 | 988 | 116 [116–120] | 108 [105–110] |
| mreact · inline | 2,706 | 0 | 3,596 | 2,706 | 116 [116–118] | 108 [106–108] |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

## Two counters and a deferred simulator

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,710 | 2 | 240 [238–244] | 240 | 229 [225–230] | 0 | 2.7 | 0.6 [0.4–1] |
| mreact | 3,914 | 5 | 240 [240–242] | 240 | 231 [228–233] | 0 | 4.6 | 0.9 [0.9–1] |
| Astro · native | 2,637 | 3 | 236 [232–242] | 236 | 227 [226–230] | 0 | 3.5 | 0.7 [0.2–0.9] |
| Astro · Preact | 11,732 | 7 | 224 [224–230] | 244 | 412 [410–414] | 188 | 7.8 | 1.2 [1.2–1.3] |
| SvelteKit | 36,440 | 15 | 240 [236–240] | 240 | 383 [381–385] | 142 | 11.3 | 2 [1.9–2.3] |
| Next.js | 140,914 | 8 | 236 [236–240] | 236 | 423 [420–425] | 184 | 36.7 | 2.4 [2.2–2.5] |
| Nuxt | 72,153 | 7 | 240 [236–242] | 240 | 308 [306–312] | 70 | 20.4 | 1.1 [1–1.4] |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,283 | 0 | 614 | 1,283 | 116 [114–118] | 109 [108–110] |
| mreact | 1,143 | 2,344 | 0 | 1,143 | 116 [112–118] | 108 [108–109] |
| Astro · native | 1,033 | 1,177 | 0 | 1,033 | 116 [116–118] | 107 [106–108] |
| Astro · Preact | 3,373 | 7,932 | 5,429 | 3,373 | 120 [116–124] | 116 [113–117] |
| SvelteKit | 1,499 | 34,514 | 533 | 1,499 | 128 [126–130] | 144 [143–145] |
| Next.js | 2,815 | 137,672 | 7,891 | 2,815 | 116 [116–118] | 142 [142–143] |
| Nuxt | 1,425 | 70,173 | 284 | 1,425 | 120 [120–124] | 154 [153–157] |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

### After scrolling to the simulator

| Implementation | Early trace visits | Added B | Total B | Scroll to enabled | Warm scroll to enabled |
| --- | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 0 | 6,683 | 8,393 | 103 [102–104] | 12 [9–14] |
| mreact | 0 | 6,979 | 10,893 | 104 [102–105] | 11 [9–14] |
| Astro · native | 0 | 6,671 | 9,308 | 107 [104–108] | 10 [7–12] |
| Astro · Preact | 0 | 7,043 | 18,775 | 106 [104–107] | 12 [12–13] |
| SvelteKit | 0 | 6,671 | 43,111 | 106 [103–108] | 13 [12–14] |
| Next.js | 0 | 6,817 | 147,731 | 111 [108–112] | 11 [11–15] |
| Nuxt | 7 | 0 | 72,153 | 10 [8–15] | 14 [12–15] |

## 128 counters

### Cold navigation

| Implementation | Initial B | Requests | FCP | LCP | All enabled | Lag | Script | Burst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,877 | 2 | 240 [238–242] | 240 | 233 [210–234] | 0 | 2.8 | 1.7 [1.5–1.7] |
| mreact | 4,339 | 5 | 248 [242–248] | 248 | 240 [239–241] | 0 | 8.4 | 1.9 [1.9–2.2] |
| Astro · native | 1,877 | 2 | 240 [238–240] | 240 | 228 [192–230] | 0 | 2.8 | 1.6 [1.4–1.7] |
| Astro · Preact | 13,884 | 7 | 220 [220–226] | 220 | 435 [435–438] | 215 | 21.9 | 5.1 [4.9–5.5] |
| SvelteKit | 37,516 | 15 | 240 [236–242] | 240 | 385 [384–388] | 146 | 14.1 | 5.4 [5.3–5.8] |
| Next.js | 141,322 | 8 | 240 [238–240] | 240 | 433 [432–434] | 194 | 46.1 | 9 [8.6–9.3] |
| Nuxt | 65,709 | 6 | 252 [244–252] | 252 | 318 [316–321] | 70 | 18.6 | 3.9 [3.4–4.3] |
| mreact · single file | 3,998 | 3 | 244 [236–250] | 244 | 240 [238–242] | 1 | 8.3 | 2.1 [1.9–2.5] |
| mreact · inline | 4,024 | 2 | 240 [236–240] | 240 | 237 [234–238] | 0 | 8.4 | 2.1 [2–2.4] |

### Transfer breakdown and repeat navigation

| Implementation | HTML B | External JS B | Inline B¹ | Warm B | Warm FCP | Warm enabled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HTML + JS | 1,450 | 0 | 211 | 1,450 | 124 [120–130] | 114 [112–115] |
| mreact | 1,845 | 2,067 | 0 | 1,845 | 128 [118–132] | 117 [115–118] |
| Astro · native | 1,450 | 0 | 202 | 1,450 | 120 [120–128] | 113 [113–114] |
| Astro · Preact | 5,525 | 7,932 | 5,052 | 5,525 | 132 [124–134] | 176 [176–178] |
| SvelteKit | 1,852 | 35,237 | 533 | 1,852 | 128 [126–132] | 152 [151–153] |
| Next.js | 3,571 | 137,324 | 12,440 | 3,571 | 128 [120–132] | 172 [171–172] |
| Nuxt | 1,727 | 63,427 | 283 | 1,727 | 124 [122–128] | 166 [166–168] |
| mreact · single file | 1,800 | 1,771 | 0 | 1,800 | 124 [116–130] | 118 [117–120] |
| mreact · inline | 3,597 | 0 | 3,596 | 3,597 | 120 [120–124] | 117 [117–118] |

¹ Inline script text measured in the live DOM before interaction, uncompressed. Includes data scripts and excludes any scripts already removed by the framework. Counted inside HTML on the wire.

## Fresh production builds

All four pages per build. Times include CLI startup. The hand-written control is generated directly and has no comparable build command.

| Implementation | Median ms | Individual runs in ms |
| --- | ---: | ---: |
| mreact | 198 | 217, 198, 196 |
| Astro · native | 471 | 699, 471, 443 |
| Astro · Preact | 615 | 815, 615, 608 |
| SvelteKit | 1,219 | 1342, 1219, 1181 |
| Next.js | 1,185 | 1598, 1185, 1158 |
| Nuxt | 1,334 | 1802, 1334, 1325 |

## Isolated counter mounts

One hot pass over 128 roots, excluding teardown, style and paint. Each path has 12 warm-ups and 60 timed passes. The counter-only alternatives are hand-written estimates.

| Path | Median ms [IQR] | Standalone JS B |
| --- | ---: | ---: |
| replay | 1.1 [0.9–1.3] | 1768 |
| plan | 0.8 [0.5–1.02] | 1084 |
| direct | 0.7 [0.2–0.9] | 974 |

## Packaging experiments

The single-file and inline rows use the same mreact output rebundled with esbuild. They are benchmark-only experiments. Both change caching and module layout. See [probes.ts](../src/probes.ts).

Deleting every data-mr-* attribute from the original document would change the following byte counts. These are size diagnostics only. Those attributes currently carry required binding information.

| Page | Raw B saved | Gzip B saved |
| --- | ---: | ---: |
| Two counters | 208 | 67 |
| 128 counters | 13445 | 471 |

[Samples](samples.json) · [Quartiles](summary.json) · [Network log](network.json) · [Parity hashes](parity.json) · [Machine and versions](environment.json) · [Compiled module hashes](inputs.json)
