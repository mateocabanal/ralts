import { fileURLToPath } from "node:url";
import { build, type BuildOptions } from "esbuild";
import type { Sources } from "./sources.js";

export const runtime = (file: string) => fileURLToPath(new URL("../" + file + ".js", import.meta.url));
export const shared: BuildOptions = {
  bundle: true, format: "esm", target: "es2022", jsx: "automatic", jsxImportSource: "ralts",
  alias: { "ralts/state": runtime("runtime/state"), "ralts/jsx-runtime": runtime("jsx-runtime"), ralts: runtime("index") },
  logLevel: "silent",
};

export async function server(root: string, pages: string[], scratch: string, input: Sources) {
  await build({
    ...shared, absWorkingDir: root, entryPoints: pages, platform: "node", packages: "external",
    outbase: "pages", outdir: scratch, outExtension: { ".js": ".mjs" },
    plugins: input.plugins("build"),
  });
}
