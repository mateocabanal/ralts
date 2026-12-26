# Build and deployment

[Home](../README.md) · [API](reference.md#raltsbuild) · [Troubleshooting](troubleshooting.md)

The build runs site code on your machine or in CI. The result can be served by a plain file host. Keep secrets, local input files and server-only packages outside the client graph and `public/`. Review a project's config and loaders before executing them.

## Routes and files

Each supported file under `pages/` must default-export a page function. The result must contain `html`, `head` and `body`. Ralts writes the doctype. Use ordinary components for reusable layouts and keep them outside `pages/`.

| Input | On disk | URL with `base: "/notes/"` |
| --- | --- | --- |
| `pages/index.tsx` | `_site/index.html` | `/notes/` |
| `pages/lab.tsx` | `_site/lab/index.html` | `/notes/lab/` |
| `pages/posts/index.tsx` | `_site/posts/index.html` | `/notes/posts/` |
| `pages/posts/cache.tsx` | `_site/posts/cache/index.html` | `/notes/posts/cache/` |
| `public/style.css` | `_site/style.css` | `/notes/style.css` |

`lab.tsx` and `lab/index.tsx` collide. Route segments accept ASCII letters, digits, underscores and hyphens. There are no dynamic route parameters. Place assets in `public/` and refer to them with `base + "style.css"`. Files are copied as-is. Symlinks and duplicate output paths fail the build. Reserve `.nojekyll`, `ralts.json` and generated asset paths for the builder.

## Add a file format

Continue from the [first site](getting-started.md). Save this optional config beside the site's `package.json`. Use Node-compatible, erasable TypeScript. Node loads this file directly, so use explicit file extensions for relative imports and avoid TSX in the config itself.

**`ralts.config.ts`**

```ts
import type { Config, Loader } from "ralts/build"

const note: Loader = (text, file) => `export default function Note() {
  return <html lang="en">
    <head><title>{${JSON.stringify(file)}}</title></head>
    <body><p>{${JSON.stringify(text.trim())}}</p></body>
  </html>
}`

export default {
  base: "/notes/",
  budgets: { initial: 8192, deferred: 12288 },
  loaders: { ".note": note }
} satisfies Config
```

```sh
printf '%s\n' 'A < B' > pages/about.note
bun run ralts build --check
cat _site/about/index.html
```

The browser should display the text **A < B**. `JSON.stringify` inserts data as a string literal in the generated TSX. Avoid inserting arbitrary text directly as source. A loader can also be asynchronous. It runs once per referenced file per build, and both the build and browser compilers share its result. TypeScript checks the loader's signature. Tests should exercise the generated code and output separately.

## Use the build API

Call the same compiler from a script when your application needs to prepare files or inspect the output. Import configuration explicitly. The programmatic API does not run the type checker or discover the config file.

**`build.ts`**

```ts
import { build, type BuildResult } from "ralts/build"
import config from "./ralts.config.ts"

const result: BuildResult = await build({ ...config, root: "." })
console.log(result.output)
console.table(result.pages)
```

Run `node build.ts` from the site root on Node 24. Add `"build.ts"` to the site's tsconfig include list to check that file too. Pass an explicit absolute `root` when invoking the script from a different directory.

## Read the byte report

Every successful build writes `_site/ralts.json` with the output format, deployment prefix and route reports. The CLI prints the same route rows. For example, the [cache demo](../examples/site/pages/cache.tsx) has two eager counters and an interaction-triggered inspector.

| Field | How to interpret it |
| --- | --- |
| `route` | Public route including `base` |
| `initial` | Gzip bytes of the entry and every statically imported JS dependency |
| `deferred` | Additional gzip bytes for each distinct dynamic target and its static imports, excluding the initial set |
| `total` | Gzip bytes of all unique reachable JS assets |

Two lazy branches may share a module. Adding every deferred number can double-count it. Use `total` for the unique graph. These metrics exclude HTML, CSS, files outside the JS graph, HTTP headers and caching. Measure actual browser transfers when comparing different frameworks.

Budgets apply per route to `initial` and to each entry in `deferred`. A failed build leaves the previous successful output in place. The builder refuses to replace an unrecognized `_site/`. Treat a recognized output directory as disposable. Put all hand-authored files in source control outside it.

## Preview a project subpath

A prefix changes URLs, while `_site/` keeps the same directory layout. From a site with Bun run the following. The preview server uses the prefix recorded in the build manifest.

```sh
bun run ralts build --check --base /notes/
bun run ralts preview --port 8080
```

Visit [the nested URL directly](http://127.0.0.1:8080/notes/lab/). Refresh it, operate the counter and follow the link back home. Confirm scripts and styles load under `/notes/`. Stop the server with Ctrl+C. In an npm starter with the same base configured, run `npm run build` and `npm run preview -- --port 8080`.

## Publish to GitHub Pages

Choose the prefix from the site's public URL. A site served at the domain root uses `/`. For a [project site](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) at `https://owner.github.io/notes/`, use `/notes/`. Build with `--check` and the chosen prefix.

Configure your existing [Pages deployment workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) to upload the contents of `_site/` as the site artifact. Its root should contain `index.html`. Include `.nojekyll` when copying the files. Generated sites pin the dependency to a public GitHub release. Commit the generated lockfile so CI uses the same archive. A CI runner needs access to your packaged dependency. A relative archive path on a developer laptop works there only if the runner also creates or receives that archive at the expected path.

Open the deployed page directly and check one nested route with JavaScript enabled and disabled. No Node process is needed after upload.
