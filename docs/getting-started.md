# Build your first site

[Home](../README.md) · [Components](components.md) · [Build and deployment](build.md)

Build a two-page site. The home page runs only at build time. The lab page adds a button that counts bytes. Both pages work under a URL prefix such as `/notes/`.

## 1. Pack the framework

Use Node 24 and Bun. Start in a directory where you can create two sibling folders. If you already have the checkout, start at `cd ralts`.

```sh
git clone https://github.com/mateocabanal/ralts.git
cd ralts
bun install --frozen-lockfile
bun run build
bun pm pack
cd ..
mkdir -p notes/pages notes/components
cd notes
printf '%s\n' '{"name":"notes","private":true,"type":"module"}' > package.json
bun add ../ralts/ralts-0.0.0.tgz
```

This installs the compiled framework, its declarations, the CLI and the TypeScript preset. The package name on a public registry may refer to unrelated software. Use the archive from this checkout.

## 2. Configure TypeScript

Create this file in `notes/`. The preset supplies strict checking and the JSX runtime. If you later import Node built-ins from your pages, install `@types/node` as a dev dependency and add `"compilerOptions": { "types": ["node"] }`.

**`tsconfig.json`**

```json
{
  "extends": "ralts/tsconfig.json",
  "include": ["pages", "components", "ralts.config.ts"]
}
```

## 3. Write a static document

**`pages/index.tsx`**

```tsx
import type { Page } from "ralts"

const Index: Page = async ({ base }) => {
  const bytesPerLine = 64
  return <html lang="en">
    <head>
      <meta charset="utf-8" />
      <title>Memory notes</title>
    </head>
    <body>
      <h1>Memory notes</h1>
      <p>The model uses {bytesPerLine} bytes per cache line.</p>
      <a href={base + "lab/"}>Count bytes</a>
    </body>
  </html>
}

export default Index
```

Page functions can await files or data during the build. `base` includes its trailing slash. Use it for links and public assets so a prefix change needs no edits to your pages.

## 4. Add a client component

**`components/LineCounter.tsx`**

```tsx
import { ref, type ClientComponent } from "ralts"

interface Props {
  bytesPerLine: number
}

export const LineCounter: ClientComponent<Props> = ({ bytesPerLine }) => {
  "use client"
  const bytes = ref<HTMLOutputElement>()
  let lines = 0

  return <section>
    <button type="button" onClick={() => {
      lines += 1
      bytes.current.value = String(lines * bytesPerLine)
    }}>Add one line</button>
    <p><output ref={bytes}>0</output> bytes</p>
  </section>
}
```

`"use client"` is the first statement **inside the exported function**. The build runs the function to produce the initial HTML. Activation runs it again in the browser, binds the ref and installs the click listener. Each click mutates the existing output. Reading `bytes.current` during rendering would be too early.

**`pages/lab.tsx`**

```tsx
import type { PageContext } from "ralts"
import { LineCounter } from "../components/LineCounter.tsx"

export default function Lab({ base }: PageContext) {
  return <html lang="en">
    <head><title>Cache line lab</title></head>
    <body>
      <a href={base}>Memory notes</a>
      <h1>Cache line lab</h1>
      <LineCounter bytesPerLine={64} />
    </body>
  </html>
}
```

## 5. Check, build and inspect

From `notes/` run the installed CLI, then serve its output. Python is just a convenient local file server.

```sh
bun run ralts build --check
cat _site/ralts.json
python3 -m http.server 8080 --bind 127.0.0.1 --directory _site
```

1. Open [the home page](http://127.0.0.1:8080/). Its entry in `ralts.json` should show `initial: 0` and `total: 0`.
2. Follow **Count bytes**. The browser should show **0 bytes** before the first click and **128 bytes** after two clicks.
3. Reload [the lab](http://127.0.0.1:8080/lab/) with JavaScript disabled. The output is still there. The button stays disabled until its listener can run.

The build command runs once. Rebuild and refresh after editing a file. Stop the preview server with Ctrl+C.

## Next experiment

Replace the counter invocation with `<LineCounter bytesPerLine={64} client:interaction />`. Rebuild and reload. Inspect the additional request when the control activates. Use the [activation guide](components.md) to choose a policy, then [preview a project subpath](build.md#preview-a-project-subpath) before you deploy.
