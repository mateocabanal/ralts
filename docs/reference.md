# Public API

[Home](../README.md) · [Component guide](components.md) · [Build guide](build.md)

Ralts is an ESM package. Use `import type` for type-only imports. The public entry points below match the [package exports](../package.json). Internal modules under `src/` and `dist/` can change independently.

## Create a project

Use [create-ralts](../packages/create-ralts/README.md) to generate a new project. The commands below run inside a site that already has Ralts installed.

## CLI

Invoke the local binary with `bun run ralts` in a consumer project. From this framework checkout use `node dist/cli.js` after `bun run build`.

```text
ralts --help
ralts check [root]
ralts dev [root] [--port 4321]
ralts preview [root] [--port 4321]
ralts build [root] [--base /repo/] [--check]
```

| Command | Executes site code | Writes output | Behavior |
| --- | --- | --- | --- |
| `dev` | Yes | `_site/` | Build, watch files, rebuild and reload connected pages |
| `preview` | No | No | Serve the existing build at its recorded base |
| `check` | No | No | Runs TypeScript with the project's tsconfig and no emit |
| `build` | Yes | `_site/` | Loads the config, compiles, renders and checks budgets |
| `build --check` | Only after a successful type check | `_site/` | Checks first, then builds |

Both servers listen on `127.0.0.1`. The default port is 4321. Use `--port 0` to select an available port. The development server injects a reload script into HTML responses only. Use `preview` for transfer measurements and zero-JS checks. If a rebuild fails, the last good output remains available.

The project directory defaults to the current working directory and precedes any flags. `--base` overrides the configured prefix. A failed check or build returns a nonzero status. TypeScript only checks files covered by the site's tsconfig. Generated loader strings are compiled during the build.

## `ralts`

| Export | Contract |
| --- | --- |
| `ref<T extends Element = HTMLOutputElement>(): Ref<T>` | Create a handle with a read-only `current: T`. Reading before binding or after release throws. |
| `useMount(fn: () => void \| Cleanup): void` | Run after refs and listeners bind. Return an optional disposer. |
| `useUnmount(fn: Cleanup): Cleanup` | Register teardown. Calling the returned function early performs it once. |
| `Cleanup` | A synchronous function returning void. |

Use hooks inside an active client instance. Registration during static rendering has no browser effects. Cleanup runs in reverse registration order. The runtime removes its own listeners and releases refs.

### Authoring types

| Type | Meaning |
| --- | --- |
| `PageContext` | Read-only `root`, the absolute build directory of the project, and `base`, the public URL prefix with trailing slash |
| `Page` | A function from `PageContext` to a `VNode` or a promise of one. The build requires a complete HTML document. |
| `Component<P>` | An ordinary component accepting `P` and returning a `Child` or promise of one |
| `ClientComponent<P>` | A synchronous function returning a `VNode`. Maps prop types to data shapes. The compiler still needs the function directive. |
| `Child` | A node, string, number, boolean, nullish value or a readonly array of children. Booleans and nullish values render no text. |
| `VNode` | An element descriptor with `type` and `props` |
| `Ref<T>` | A handle to a bound element |
| `Handler<T, E>` | A native event handler with `currentTarget` narrowed to element `T` and event type `E` |
| `Directives` | Zero or one of the six [activation policies](components.md#choose-when-to-activate) |
| `JSX` | Types scoped to the automatic JSX runtime |

### Native JSX

Use HTML attributes such as `class`, `for` and string `style`. Attributes accept strings, numbers and booleans. Use strings for ARIA states. Use `onClick`, `onInput`, `onKeyDown` and other native event names in client components. The runtime lowercases the part after `on`. The native double-click event is `onDblClick`. Void elements accept no children. The `data-ralts-*` namespace belongs to the runtime.

## `ralts/state`

| Export | Contract |
| --- | --- |
| `useState<T>(initial): [Reactive<T>, Setter<T>]` | Pass a value or a lazy initializer. The getter reads the latest value. The setter accepts a replacement or an updater from the previous value. |
| `useEffect(fn: () => void \| Cleanup): Cleanup` | Run after binding. Track synchronous getter reads. Run cleanup before reruns and on disposal. Return a manual stop function. |
| `Reactive<T>` | A tracked getter called with no arguments |
| `Setter<T>` | A write function returning void |

Writing state schedules subscribed effects in a microtask. It does not rerun the component. See [explicit updates](components.md#choose-how-updates-propagate).

## `ralts/build`

`build(options?: BuildOptions): Promise<BuildResult>` runs in Node. The caller supplies configuration directly. Only the CLI discovers `ralts.config.ts`.

| Input | Type | Default |
| --- | --- | --- |
| `root` | `string`, on `BuildOptions` only | Current working directory |
| `base` | `BasePath` | `"/"` |
| `budgets.initial` | Nonnegative safe integer, gzip bytes | 8192 |
| `budgets.deferred` | Nonnegative safe integer, gzip bytes per deferred import | 12288 |
| `loaders` | Record of dot-prefixed extensions and `Loader` functions | Empty |

`Config` contains optional `base`, `budgets` and `loaders`. `BuildOptions` extends it with optional `root`. `Budgets` contains the two limits. Supply either or both in a config. A `BasePath` starts and ends with a slash. Each nonempty segment accepts ASCII letters, digits, underscores and hyphens.

A `Loader` receives UTF-8 text and a project-relative filename with forward slashes. It returns TSX source as a string or a promise of a string. See [loader example](build.md#add-a-file-format).

`BuildResult.output` is the absolute output directory. `BuildResult.pages` is an array of `PageReport` values. Each has `route` including the deployment prefix, `initial` in gzip bytes, `deferred` as an array of byte counts and `total` as the deduplicated JS transfer. The three size fields form `Sizes` in the implementation. Use `PageReport` for the public type. See [budget accounting](build.md#read-the-byte-report).

## TypeScript and JSX entry points

Extend `ralts/tsconfig.json` for strict NodeNext type checking, DOM types, no emit and the automatic TSX runtime. `ralts/jsx-runtime` and `ralts/jsx-dev-runtime` supply `jsx`, `jsxs`, `jsxDEV` and `Fragment` to tooling. Augment `JSX.IntrinsicElements` on `ralts/jsx-runtime` to type custom elements. See the [authoring type tests](../tests/types/authoring.tsx) for a checked example.

TypeScript catches many invalid prop shapes and conflicting activation directives. Run a build to check actual values, conditional branches, loader output and the document structure.
