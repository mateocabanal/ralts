# create-ralts

Create a TypeScript site with live reload and static production output. You need Node 24 or newer and either npm or Bun. The generator and framework are distributed through [GitHub Releases](https://github.com/mateocabanal/ralts/releases/tag/v0.1.0). The bare `ralts` package on npm is unrelated.

## Start a site

Pick one of these commands. Omit `my-app` in a terminal to choose the project name, template, package manager and whether to install dependencies.

```sh
npx https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz my-app
```

```sh
bunx create-ralts@https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz my-app
```

Run `cd my-app` and `npm run dev` or `bun run dev`. Open the printed address. Edits to `pages/index.tsx` rebuild and reload the page. The production build goes in `_site/`.

## Templates

- **starter** has a TSX page, CSS and an interactive layer counter. Open `components/Layers.tsx` to see how a native event handler updates a ref.
- **minimal** starts with one static TSX page and zero browser JavaScript.

Both templates include a strict TypeScript preset, typed site config, local scripts and a project README. The framework is a version-pinned development dependency. Keep the lockfile with the generated project.

## Options

| Argument | Meaning |
| --- | --- |
| `[directory]` | Use a new or empty directory, including `.`. Existing `.git`, `.gitignore` and `.DS_Store` are preserved. |
| `-t, --template` | `starter` by default, or `minimal` |
| `-p, --package-manager` | `npm` or `bun`. Defaults to the invoking runner. |
| `--base` | Deployment prefix including both slashes, such as `/notes/`. Defaults to `/`. |
| `--no-install` | Write the site without installing its dependencies. Run `npm install` or `bun install` later. |
| `-y, --yes` | Accept defaults. With no directory, use `my-ralts-app`. |
| `-v, --version` | Print the generator version |
| `-h, --help` | Print command help |

## Scripted setup

A directory argument skips the setup questions. The first `--yes` in this command belongs to npx and accepts the runner's package download. The project install happens separately.

```sh
npx --yes https://github.com/mateocabanal/ralts/releases/download/v0.1.0/create-ralts.tgz notes --template minimal --base /notes/
cd notes
npm run check
npm run build
npm run preview
```

The preview uses the deployment prefix from the last build. To change the port, use `npm run dev -- --port 3000` or `bun run dev --port 3000`. For a failed dependency installation, keep the generated directory and retry installation there. The generator refuses to overwrite a populated project.

[First site](https://github.com/mateocabanal/ralts/blob/main/docs/getting-started.md) · [GitHub Pages](https://github.com/mateocabanal/ralts/blob/main/docs/build.md)
