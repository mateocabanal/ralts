# Working in ralts

This repository builds a TypeScript framework for static sites. If you are **using** ralts in a site, start with the [site author guide](docs/getting-started.md) and [API](docs/reference.md). If you are **changing** ralts, use the map and checks below. [llms.txt](llms.txt) indexes the same material for tools without a checkout.

## Start here

Use Node 24 and Bun from the repository root. Check the working tree before editing. The main package uses `bun.lock`. The independent benchmark project uses its own npm lockfile. Keep comparison frameworks out of the main dependency graph.

```sh
bun install --frozen-lockfile
bun run test
```

`bun run test` compiles the package, checks the example and type fixtures, then runs Node tests including the documentation examples. `bun run demo` builds `examples/site/_site/`. The source of truth is `src/`. The package resolves its own imports through `dist/`, so rebuild after a change before invoking the CLI or a focused Node test.

## Match the change to its evidence

| Task | Inspect first | Focused check after `bun run build` |
| --- | --- | --- |
| Project generator, templates | [Generator](packages/create-ralts/src/cli.ts), [templates](packages/create-ralts/templates) | `node --test tests/create.test.mjs` |
| Development and preview servers | [Server](src/serve.ts) | `node --test tests/serve.mjs` |
| CLI, checked builds, config discovery | [CLI](src/cli.ts), [config types](src/compiler/config.ts) | `node --test tests/cli.test.mjs` |
| Routes, asset prefixes, staging, budget failures | [Builder](src/compiler/index.ts), [linker](src/compiler/browser.ts) | `node --test tests/build.test.mjs` |
| Loader support | [Sources](src/compiler/sources.ts) | `node --test tests/loaders.test.mjs` |
| Directive discovery and splitting | [Marker](src/compiler/mark.ts), [isolation](src/compiler/split.ts) | `node --test tests/runtime.test.mjs tests/build.test.mjs` |
| DOM markers, activation, cleanup | [Tree](src/runtime/tree.ts), [binder](src/runtime/bind.ts), [startup](src/runtime/start.ts) | `bun run test:browser` |
| Signals and lifecycle | [State](src/runtime/state.ts), [lifecycle](src/runtime/lifecycle.ts) | `node --test tests/runtime.test.mjs` and browser tests |
| JSX types and package exports | [Exports](package.json), [authoring fixtures](tests/types/authoring.tsx) | `bun run check` plus a packed consumer for resolution changes |
| Guides and snippets | [Documentation test](tests/docs.test.mjs) | `node --test tests/docs.test.mjs` |

### Real browser checks

Install Google Chrome. The browser test uses an existing Playwright installation or the absolute path in `RALTS_PLAYWRIGHT`. If benchmark dependencies are already installed, the following works from the repository root.

```sh
RALTS_PLAYWRIGHT="$PWD/benchmarks/node_modules/playwright-core/index.mjs" bun run test:browser
```

To get that dependency in a fresh checkout use `(cd benchmarks && npm ci --ignore-scripts --no-audit --no-fund)`. The test covers initial HTML without JS, independent state, keyboard activation, all six triggers, a subpath, removal cleanup and measured gzip sizes. For a change to performance, follow the [comparison protocol](benchmarks/README.md) and report cold and warm results separately. A full run replaces `benchmarks/results/`. Keep the historical `benchmarks/baseline/` measurements intact.

## Contracts to preserve

- Ordinary pages may be async. Produce a complete document that works on static hosting. Static pages emit zero framework JavaScript.
- An exported client function runs synchronously. Keep the build-time and browser walks consistent in tag order and binding count. Check `client:only` separately.
- The browser attaches to existing elements. Preserve element identity and explicit updates. Keep optional state, compilers, loaders and server-only dependencies out of routes that do not need them.
- Validate values at the JSON boundary even when TypeScript accepts a shape. Keep build-only data and server paths out of serialized client props.
- Preserve public prefixes, eager-only preloads, per-import budget accounting, and the last good output when a build fails. An unknown output directory may contain user files.
- Keep site-specific editors, storage integrations, virtual filesystems and deployment adapters in applications. See [architecture](docs/design.md) for extension points.

## Generator packaging

The framework and [create-ralts](packages/create-ralts/README.md) share a version. The generator has its own TypeScript entry and no runtime dependencies. `bun run pack:release` compiles both and writes the two GitHub release assets to `artifacts/`. Generated projects depend on the versioned framework asset. Verify both installers, including their lockfiles, before announcing a release. Keep templates under `packages/create-ralts/templates/` and generated output out of source control.

## Documenting changes

Update the reference and the relevant guide when an export, directive, flag or default changes. Keep copyable snippets labelled with their relative filename. The documentation test assembles these files into a temporary project. Add positive and negative TSX fixtures for type changes. Check the archive and local installation using [the quickstart](docs/getting-started.md) when editing package metadata.

Describe what was run, what was observed and any remaining verification gaps. Distinguish local builds from deployed sites and measured experiments from changes to the shipped runtime.
