import { createHash } from "node:crypto";
import { jsx, type Component, type Props } from "../jsx-runtime.js";
import { clientKey, isNode, native, prepare } from "../runtime/tree.js";
import { directive, type Mode } from "../runtime/activation.js";
import { html } from "../runtime/html.js";

export type Boundary = { id: string; file: string; name: string; mode: Mode };
export type Page = { route: string; html: string; roots: Boundary[] };

function serialize(input: Props) {
  return encodeURIComponent(JSON.stringify(input, function (this: Props, key, value) {
    // JSON calls toJSON before the replacer. Fail if it changes the prop type.
    if (typeof this[key] !== typeof value || (this[key] !== null && value === null)) {
      throw Error("Props crossing a client boundary must be JSON data.");
    }
    if (["bigint", "function", "undefined", "symbol"].includes(typeof value) ||
        (typeof value === "number" && !Number.isFinite(value)) ||
        (value && typeof value === "object" && !Array.isArray(value) &&
          (Object.getPrototypeOf(value) !== Object.prototype || isNode(value)))) {
      throw Error("Props crossing a client boundary must be JSON data.");
    }
    return value;
  }));
}

export async function render(route: string, page: Component, base: string, dir: string): Promise<Page> {
  const roots = new Map<string, Boundary>();
  async function visit(value: unknown): Promise<unknown> {
    if (Array.isArray(value)) return Promise.all(value.map(visit));
    if (!isNode(value)) return value;
    const { type, props: input } = value;
    if (typeof type === "string") {
      const node = native(type, input);
      node.props.children = await visit(input.children);
      return node;
    }
    const key = Reflect.get(type, clientKey) as [string, string] | undefined;
    if (!key) {
      if (Object.keys(input).some(k => k.startsWith("client:"))) {
        throw Error(type.name + ' needs an exported "use client" function for activation.');
      }
      return visit(await type(input));
    }
    const [file, name] = key;
    const { props, attrs } = directive(input);
    const mode = (attrs["data-ralts-when"] ?? "load") as Mode;
    const id = createHash("sha256").update(JSON.stringify([file, name, mode])).digest("hex").slice(0, 16);
    roots.set(id, { id, file, name, mode });
    const encoded = serialize(props);
    const node = mode === "only" ? jsx("div", {}) : prepare(type, props).node;
    Object.assign(node.props, attrs, { "data-ralts-root": id });
    if (Object.keys(props).length) node.props["data-ralts-props"] = encoded;
    return node;
  }
  const root = await visit(jsx(page, { base, root: dir }));
  if (!isNode(root) || root.type !== "html") throw Error(route + " must render an html document.");
  const result = await html(root);
  if (!result.includes("</head>") || !result.includes("</body>")) throw Error(route + " needs head and body.");
  return { route, html: "<!doctype html>" + result, roots: [...roots.values()].sort((a,b) => a.id.localeCompare(b.id)) };
}
