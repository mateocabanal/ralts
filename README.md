# ralts

**Build static sites in TypeScript. Ship JavaScript only where a reader can use it.**

Write a page as an async TSX function. Ralts runs it at build time and writes a complete HTML document. Mark a function with `"use client"` to add behavior to part of the page. The browser attaches native listeners and refs to the HTML that's already there. A page with no client components ships zero framework JavaScript.

[Build your first site](docs/getting-started.md) · [API reference](docs/reference.md) · [For agents](llms.txt) · [Benchmarks](benchmarks/findings.md)

## Create a site

Use Node 24 or newer. Pick one runner. The generator installs the matching framework from [GitHub Releases](https://github.com/mateocabanal/ralts/releases/tag/v0.1.0).

**npm**

```sh
npx https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz my-app
cd my-app
npm run dev
```

**Bun**

```sh
bunx create-ralts@https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz my-app
cd my-app
bun run dev
```

Open the printed URL and edit `pages/index.tsx`. Omit `my-app` for interactive setup. Add `--template minimal` for a single static page, or `--base /notes/` for a GitHub Pages project. Run `npm run build` or `bun run build` to generate `_site/`. [All starter options](packages/create-ralts/README.md).

## Run the repository demo

The checkout includes a separate two-page example. Use Node 24 and Bun.

```sh
git clone https://github.com/mateocabanal/ralts.git
cd ralts
bun install --frozen-lockfile
bun run demo
python3 -m http.server 8080 --bind 127.0.0.1 --directory examples/site/_site
```

Open [the article](http://127.0.0.1:8080/) with the Network panel visible. Follow the link to [the cache example](http://127.0.0.1:8080/cache/). The two counters load together. The address inspector waits until you approach it with the pointer or activate it with the keyboard. Disable JavaScript and reload to inspect the initial values.

## One component, two instances

**`components/Counter.tsx`**

```tsx
import { ref, type ClientComponent } from "ralts"

export const Counter: ClientComponent<{ start: number }> = ({ start }) => {
  "use client"
  const output = ref<HTMLOutputElement>()
  let count = start

  return <section>
    <button type="button" onClick={() => { output.current.value = String(++count) }}>
      Add one
    </button>
    <output ref={output}>{start}</output>
  </section>
}
```

**`pages/index.tsx`**

```tsx
import type { Page } from "ralts"
import { Counter } from "../components/Counter.tsx"

const Home: Page = () => <html lang="en">
  <head><title>Two counters</title></head>
  <body>
    <Counter start={2} />
    <Counter start={0} client:visible />
  </body>
</html>

export default Home
```

Both initial values are in the document. Each instance owns its count. Clicking a button changes exactly one output. The second instance waits until it is near the viewport, even if the first has already loaded the shared module.

## Choose a guide

| Goal | Start here |
| --- | --- |
| Create a project from scratch | [Getting started](docs/getting-started.md) |
| Choose an activation policy or update the DOM | [Components, state and cleanup](docs/components.md) |
| Look up an import, type, CLI flag or default | [Public API](docs/reference.md) |
| Add a content format, set budgets or deploy to GitHub Pages | [Build and deployment](docs/build.md) |
| Upgrade an existing project or debug a failed build | [Migration and troubleshooting](docs/troubleshooting.md) |
| Understand how the compiler splits code | [Architecture](docs/design.md) |
| Work on the framework itself | [Contributor and agent instructions](AGENTS.md) |

Ralts fits sites where every URL can be built ahead of time. There is no request-time server, client router or automatic component rerender. Applications own data sources, styling, navigation and publishing. The artifact is the contents of `_site/`.

The name comes from Ralts, the Pokémon.
