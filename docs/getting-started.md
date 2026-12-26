# Build your first site

[Home](../README.md) · [Components](components.md) · [Build and deployment](build.md)

Build a two-page site. The home page runs only at build time. The lab page adds a button that counts bytes. Both pages work under a URL prefix such as `/notes/`.

## 1. Create the project

Use Node 24 or newer. Pick one command to create a minimal TypeScript site. Both install the matching Ralts release and create the configuration shown in step 2.

```sh
npx https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz notes --template minimal
```

```sh
bunx create-ralts@https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz notes --template minimal
```

Then run `cd notes` and create a `components` directory. Replace the generated home page with the example in step 3. Add a new page in step 4. The default starter also includes an interactive example if you want to skip straight to editing.

### Alternative for framework developers

Build from a local checkout if you are testing changes to Ralts itself.

#### Pack the framework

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
bun add ../ralts/ralts-0.1.0.tgz
```

This installs the compiled framework, its declarations, the CLI and the TypeScript preset. The package name on a public registry may refer to unrelated software. Use the archive from this checkout.

## 2. Configure TypeScript

Check this file in `notes/`, or create it if you installed from a local checkout. The preset supplies strict checking and the JSX runtime. If you later import Node built-ins from your pages, install `@types/node` as a dev dependency and add `"compilerOptions": { "types": ["node"] }`.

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

From `notes/` build the site and serve the exact output locally. Use `npm run` in place of `bun run` with npm. For a manual checkout install, run `bun run ralts build --check` and `bun run ralts preview --port 8080` instead.

```sh
bun run build
cat _site/ralts.json
bun run preview --port 8080
```

1. Open [the home page](http://127.0.0.1:8080/). Its entry in `ralts.json` should show `initial: 0` and `total: 0`.
2. Follow **Count bytes**. The browser should show **0 bytes** before the first click and **128 bytes** after two clicks.
3. Reload [the lab](http://127.0.0.1:8080/lab/) with JavaScript disabled. The output is still there. The button stays disabled until its listener can run.

Stop the preview server with Ctrl+C. Use `npm run dev` or `bun run dev` in a generated site to rebuild and reload automatically while editing.

## Next experiment

Replace the counter invocation with `<LineCounter bytesPerLine={64} client:interaction />`. Rebuild and reload. Inspect the additional request when the control activates. Use the [activation guide](components.md) to choose a policy, then [preview a project subpath](build.md#preview-a-project-subpath) before you deploy.
