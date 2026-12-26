import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { framework, write } from "./projects.ts";
import { hash } from "./server.ts";

const dist = join(framework, "dist");
const files = readdirSync(dist, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".js"))
  .sort();
const inputs = {
  framework: JSON.parse(readFileSync(join(framework, "package.json"), "utf8")).version,
  compiledModules: Object.fromEntries(files.map((file) => [file, hash(readFileSync(join(dist, file)))])),
  dependencies: hash(readFileSync("package-lock.json")),
  frameworkDependencies: hash(readFileSync(join(framework, "bun.lock"))),
};
write("results/inputs.json", JSON.stringify(inputs, null, 2) + "\n");
