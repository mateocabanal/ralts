import type { PageContext } from "ralts";
import { readFile } from "node:fs/promises";

// This module runs in Node. The published page has no framework script.
export default async function Index({ base, root }: PageContext) {
  const title = (await readFile(root + "/heading.txt", "utf8")).trim();
  return <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <title>{title}</title>
      <link rel="stylesheet" href={base + "style.css"} />
    </head>
    <body>
      <main>
        <small>ralts / 01</small>
        <h1>{title}</h1>
        <p>Node read this title from a text file before the page was published.
          Open the page source and you’ll find the whole article and no scripts.</p>
        <a href={base + "cache/"}>Try an interactive example →</a>
      </main>
    </body>
  </html>;
}
