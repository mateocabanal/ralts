# My Ralts site

Use Node 24 or newer. Run `__PM__ install` if dependencies are missing, then `__PM__ run dev`. Edit `pages/index.tsx` and save to rebuild and reload the browser.

| Command | Result |
| --- | --- |
| `__PM__ run dev` | Build, serve locally and watch for edits |
| `__PM__ run check` | Check TypeScript without emitting files |
| `__PM__ run build` | Check types and generate the static site in `_site/` |
| `__PM__ run preview` | Serve the most recent build without editing it |

## Publishing

Commit the lockfile. Set `base` in `ralts.config.ts` to the public prefix (currently `__BASE__`). For a GitHub Pages project at `/my-repo/`, use that prefix and build links from the page's `base`. Deploy the contents of `_site/` including `.nojekyll`.

The framework dependency is pinned to an official Ralts GitHub release. To upgrade, change its URL to a newer release in `package.json` and install again.

[Guides](https://github.com/mateocabanal/ralts/tree/main/docs) · [Component model](https://github.com/mateocabanal/ralts/blob/main/docs/components.md) · [Build and deployment](https://github.com/mateocabanal/ralts/blob/main/docs/build.md)
