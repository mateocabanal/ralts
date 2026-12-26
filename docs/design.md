# How ralts builds a page

[Home](../README.md) · [Public API](reference.md) · [Contributor guide](../AGENTS.md)

The framework has two jobs. At build time it produces a complete document and identifies the code needed for interaction. In the browser it attaches that code to individual elements. The site owns its content model, styling, navigation and deployment.

## Trace the cache demo

Start at [the page](../examples/site/pages/cache.tsx). It renders two instances of [Counter](../examples/site/components/Counter.tsx) and an [Inspector](../examples/site/components/Inspector.tsx) that waits for interaction.

```text
pages/cache.tsx
    ├── Node build ────► cache/index.html
    │                     ├── Counter   start=2
    │                     ├── Counter   start=0
    │                     └── Inspector address=192
    └── browser entry ─► start both counters
                      └► on interaction ─► import Inspector + state
```

There are three roots and two distinct client components on this page. Both counters share code and get independent closures. The initial values are ordinary HTML. The inspector's state implementation stays outside the initial graph as long as no eager code imports it.

### 1. Discover and compile

[The CLI](../src/cli.ts) handles arguments, optional type checking and config discovery. [The builder](../src/compiler/index.ts) resolves the root, orders supported pages, detects route collisions and creates a staging directory. Use `build()` directly when the calling application owns configuration.

[Sources](../src/compiler/sources.ts) reads project files. A registered loader's promise is cached for one build so the build and browser passes see identical generated TSX. [The build compiler](../src/compiler/modules.ts) bundles pages for Node with external packages resolved at build time.

[The marker](../src/compiler/mark.ts) inspects the TypeScript syntax tree when a file may contain a client directive. It adds metadata to eligible functions in the build copy. The browser compiles the original source. [Function discovery](../src/compiler/function.ts) unwraps type assertions and `satisfies` in both passes.

### 2. Render HTML and record boundaries

[The renderer](../src/compiler/render.ts) awaits ordinary components. At a marked function it separates the activation directive from props, validates and encodes public data, and derives a shared identifier from the relative file path, export and activation mode. Each root carries its own props. A browser-only root gets an empty wrapper.

[Tree preparation](../src/runtime/tree.ts) walks native elements in order. It records refs, listeners and disabled controls. [The HTML serializer](../src/runtime/html.ts) stays in the build graph. The reserved `data-ralts-*` attributes are a private contract between these stages and the browser. Avoid selectors that depend on their exact values.

### 3. Link and stage

[The browser compiler](../src/compiler/browser.ts) creates entries only for pages with client roots. It emits static imports for immediate work and dynamic imports for deferred work, then follows esbuild's module graph to generate preloads and measure [gzip budgets](build.md#read-the-byte-report).

[Export isolation](../src/compiler/split.ts) separates independent functions in eligible modules. If the module has shared state, side effects or references between sibling helpers, preserving its behavior takes priority. Place a costly optional feature in its own module when splitting matters.

The builder writes documents, assets, a manifest and public files into staging. It checks output ownership, moves an existing recognized build aside and swaps in the new one. If the final move fails it attempts to restore the previous output. A failed rollback leaves the previous directory available for recovery. Keep any such files until the site is recovered.

### 4. Activate and release

[Startup](../src/runtime/start.ts) finds each matching root and registers its [trigger](../src/runtime/activation.ts). The [binder](../src/runtime/bind.ts) decodes the props and repeats tree preparation in an instance scope. It checks the tags and marker order, associates refs, installs handlers and enables eligible controls. For `client:only` the [browser renderer](../src/runtime/only.ts) creates the children first.

[Lifecycle scopes](../src/runtime/lifecycle.ts) run mount callbacks once after binding. The optional [state module](../src/runtime/state.ts) schedules effects. It has no component render loop. A shared mutation observer releases disconnected instances. The runtime also handles removal while a deferred module is loading and preserves the page on back-forward cache suspension.

## Where to extend

| Need | Smallest useful extension |
| --- | --- |
| A new file format | A typed loader in the site's config |
| Shared layout, content queries or an index | A build-time component or ordinary TypeScript module |
| Integration with a browser library | A typed ref and mount callback with disposal |
| A custom element | Augment `JSX.IntrinsicElements` in `ralts/jsx-runtime` |
| Deployment policy, postprocessing or a stricter total size cap | Wrap the programmatic build and inspect its report |

Keep optional packages on the paths that use them. A static page must keep zero framework JS when an unrelated route gains interactivity. Compare the real browser graph and retained DOM behavior before adopting compiler optimizations. [The benchmark notes](../benchmarks/findings.md) separate experiments from shipped behavior.
