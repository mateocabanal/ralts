import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";

export const usage = `Usage: create-ralts [directory] [options]

  -t, --template starter|minimal   Interactive demo or plain HTML (default: starter)
  -p, --package-manager npm|bun    Defaults to the invoking runner
      --base /repo/                Deployment prefix (default: /)
      --no-install                 Write files without installing dependencies
  -y, --yes                        Accept defaults, including my-ralts-app if omitted
  -v, --version                    Show the generator version
  -h, --help                       Show this help

Use "." in an empty directory. Omit the directory for interactive setup.`;

export type Options = {
  directory: string;
  template: "starter" | "minimal";
  manager: "npm" | "bun";
  install: boolean;
  base: string;
};

function choice<T extends string>(value: string, allowed: readonly T[], label: string): T {
  const match = allowed.find(option => option === value);
  if (!match) throw Error("Expected " + label + " to be " + allowed.join(" or ") + ".");
  return match;
}

export async function options(version: string): Promise<Options | void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      template: { type: "string", short: "t" },
      "package-manager": { type: "string", short: "p" },
      base: { type: "string", default: "/" },
      "no-install": { type: "boolean" },
      yes: { type: "boolean", short: "y" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  if (values.help) return console.log(usage);
  if (values.version) return console.log(version);
  if (positionals.length > 1) throw Error("Specify one project directory.");
  if (!/^\/(?:[\w-]+\/)*$/.test(values.base)) throw Error("Expected --base / or /my-repo/.");
  const interactive = !positionals.length && !values.yes && process.stdin.isTTY && process.stdout.isTTY;
  if (!interactive && !positionals.length && !values.yes) throw Error(usage);

  const runner = process.env.npm_config_user_agent?.startsWith("bun/") || process.versions.bun ? "bun" : "npm";
  const rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : undefined;
  const cancel = new AbortController();
  rl?.on("SIGINT", () => cancel.abort());
  async function ask(label: string, fallback: string) {
    if (!rl) return fallback;
    return (await rl.question(label + " (" + fallback + ") ", { signal: cancel.signal })).trim() || fallback;
  }
  try {
    const directory = positionals[0] ?? await ask("Project directory", "my-ralts-app");
    if (!directory.trim() || /[\x00-\x1f\x7f]/.test(directory)) throw Error("Invalid project directory.");
    const template = choice(values.template ?? await ask("Template [starter/minimal]", "starter"),
      ["starter", "minimal"], "template");
    const manager = choice(values["package-manager"] ?? await ask("Package manager [npm/bun]", runner),
      ["npm", "bun"], "package manager");
    const install = !values["no-install"] && ["y", "yes"].includes(choice(
      (await ask("Install dependencies? [Y/n]", "y")).toLowerCase(), ["y", "yes", "n", "no"], "answer"));
    return { directory, template, manager, install, base: values.base };
  } finally {
    rl?.close();
  }
}
