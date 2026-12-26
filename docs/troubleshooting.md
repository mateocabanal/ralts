# Migration and troubleshooting

[Home](../README.md) · [Component model](components.md) · [Build guide](build.md)

## Migrate from mreact

The new name covers the checkout, package, CLI, config, internal browser markers and output manifest. A site already published as a set of static files keeps working. Rebuild the site as a unit when migrating. HTML and JavaScript from different builds may have different markers.

| Previous | Current |
| --- | --- |
| `mreact`, `mreact/state`, `mreact/build` | `ralts`, `ralts/state`, `ralts/build` |
| `mreact/tsconfig.json`, `mreact/jsx-runtime` | `ralts/tsconfig.json`, `ralts/jsx-runtime` |
| `mreact.config.ts` | `ralts.config.ts` |
| `mreact build --check` | `ralts build --check` |
| `_site/mreact.json` | `_site/ralts.json` |
| `MREACT_PLAYWRIGHT`, `MREACT_ROOT` | `RALTS_PLAYWRIGHT`, `RALTS_ROOT` |

1. Pack the checkout and install the [local archive](getting-started.md#1-pack-the-framework). Remove the old dependency and update the lockfile.
2. Rename the config. Update imports, package scripts, tsconfig, editor settings, JSX module augmentations and CI commands. If only the old config is present, the CLI stops so the previous base and budgets cannot be silently lost.
3. Run a checked build. The builder recognizes the old `mreact-static-v1` manifest when no new manifest exists. A successful build replaces it with `ralts-static-v1`. An unknown current stamp still blocks replacement.
4. Update any tooling that consumes the manifest. Prefer role and label selectors to generated `data-ralts-*` attributes. Test the deployment prefix, keyboard input and deferred requests before publishing.

## Diagnose by symptom

| Symptom | Check | Fix |
| --- | --- | --- |
| TypeScript cannot resolve the JSX runtime | Is the installed dependency built? Does the project use ESM? | Repack after compiling, set `"type": "module"`, extend `ralts/tsconfig.json` and restart the editor's TS server. |
| No page discovered | File extension and location | Move documents under `pages/`. Register non-TSX formats through `loaders`. |
| Two files have the same route | A flat page and an index page map to one path | Keep one of `guide.tsx` or `guide/index.tsx`. |
| A client directive is rejected | Function export, source extension and directive placement | Use a named export in project-local TSX. Put `"use client"` first inside the function and one `client:*` policy on the invocation. |
| Props must be JSON data | Inspect actual values, including optional fields | Omit missing keys, convert dates to strings and define callbacks inside the client component. |
| A ref throws during rendering | Read occurs before binding | Move the read into an event, mount callback or effect. Use a separate ref for each element. |
| Build and browser rendered different controls | Conditional markup, invalid HTML nesting or mixed assets | Keep binding order and tag names stable. Read browser state after binding. Deploy the whole output together. |
| State changes but text stays the same | JSX captures an initial value | Assign to a ref in the handler, or read the getter in `useEffect` and update the DOM there. |
| First interaction only enables the widget | `client:interaction` does not replay input | Use immediate activation for a first-click action. |
| CSS or JS returns 404 on a project site | Compare the requested URL with `base` | Use the correct trailing-slash prefix and build links from `base`. [Mount the prefix locally](build.md#preview-a-project-subpath). |
| An output directory is rejected | Check `_site/ralts.json` and the directory's owner | Move unknown files to a safe location and rebuild into a fresh output directory. Never fabricate a stamp. |
| A route exceeds its JS budget | Compare initial, deferred and unique totals | Check eager imports, dependencies shared with an eager sibling and module side effects. Move optional work behind its own import and remeasure. |

## Narrow down a browser failure

Start with the generated document and disable JavaScript. A server-rendered client component should already have its initial content. A browser-only component has an empty placeholder by design. Then re-enable JavaScript, reload with the network panel open and inspect the first failed request or exception. If a module never appears, test the component with default activation to separate a trigger problem from a module problem.

For a reproducible bug report, include the Node and browser versions, CLI command, smallest page and component, configured base, affected report row and exact error. Leave private source data and credentials out.
