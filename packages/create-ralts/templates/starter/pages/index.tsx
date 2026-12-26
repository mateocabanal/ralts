import type { Page } from "ralts";
import { Layers } from "../components/Layers.tsx";

const repo = "https://github.com/mateocabanal/ralts";

const Home: Page = ({ base }) => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>My Ralts site</title>
      <link rel="stylesheet" href={base + "style.css"} />
    </head>
    <body>
      <header>
        <a href={base} class="brand"><i aria-hidden="true" />ralts</a>
        <nav>
          <a href={repo + "/blob/main/docs/reference.md"}>API</a>
          <a href={repo}>GitHub ↗</a>
        </nav>
      </header>
      <main>
        <div>
          <h1>Hello, ralts<span>.</span></h1>
          <p>Your site is running. Edit <code>pages/index.tsx</code> and save to see your changes.</p>
          <a class="guide" href={repo + "/blob/main/docs/components.md"}>Explore components →</a>
        </div>
        <Layers />
      </main>
    </body>
  </html>
);

export default Home;
