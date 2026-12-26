import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync } from "node:fs";
import { resolve } from "node:path";

const output = resolve("artifacts");
const creator = "packages/create-ralts";
const version = dir => JSON.parse(readFileSync(resolve(dir, "package.json"), "utf8")).version;
const tag = version(".");
if (tag !== version(creator)) throw Error("Release the generator and framework at the same version.");
mkdirSync(output, { recursive: true });
for (const cwd of [".", creator]) {
  execFileSync("bun", ["pm", "pack", "--destination", output], { cwd, stdio: "inherit" });
}
renameSync(resolve(output, `create-ralts-${tag}.tgz`), resolve(output, "create-ralts.tgz"));
console.log(`Ready for v${tag} in artifacts/\n  create-ralts.tgz\n  ralts-${tag}.tgz`);
