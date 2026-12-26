import type { PageContext } from "ralts";
import { Counter } from "../components/Counter.js";
import { Inspector } from "../components/Inspector.js";

export default function Cache({ base }: PageContext) {
  return <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <title>Cache lines</title>
      <link rel="stylesheet" href={base + "style.css"} />
    </head>
    <body>
      <main>
        <small>ralts / 02</small>
        <h1>Counting cache lines</h1>
        <p>Assume each cache line holds 64 bytes. Both counters bind to existing HTML and keep their own state.</p>
        <Counter start={2} />
        <Counter start={0} />
        <h2>Address inspector</h2>
        <p>The browser downloads this component on interaction.</p>
        <Inspector client:interaction />
        <a href={base}>← Read the static page</a>
      </main>
    </body>
  </html>;
}
