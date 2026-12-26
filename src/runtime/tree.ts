import { jsx, type Props, type Component, type VNode } from "../jsx-runtime.js";

export const clientKey = Symbol.for("ralts.client");
export type Binding = { tag: string; ref?: object; events: [string, EventListener][]; enable: boolean };

export function isNode(node: unknown): node is VNode {
  return !!node && typeof node === "object" && "type" in node && "props" in node;
}

// Both passes visit the same native elements in preorder. No event code goes into HTML.
export function native(tag: string, props: Props, bindings?: Binding[]) {
  const attrs: Props = {};
  const events: Binding["events"] = [];
  let ref: object | undefined;
  for (const [name, value] of Object.entries(props)) {
    if (name === "children" || value == null) continue;
    if (name === "ref" || /^on/i.test(name)) {
      if (!bindings) throw Error(name + ' requires a "use client" component.');
      if (name === "ref" && typeof value === "object") ref = value;
      else if (/^on[A-Z]/.test(name) && typeof value === "function") {
        events.push([name.slice(2).toLowerCase(), value as EventListener]);
      } else throw Error("Invalid binding " + name);
      continue;
    }
    if (name.startsWith("client:") || name.startsWith("data-ralts-") ||
        !/^[A-Za-z_:][A-Za-z0-9_.:-]*$/.test(name) ||
        !["string", "number", "boolean"].includes(typeof value)) throw Error("Unsupported attribute " + name);
    attrs[name] = value;
  }
  if (bindings && (ref || events.length)) {
    const enable = events.length > 0 && !props.disabled && /^(button|select|textarea|input)$/.test(tag);
    attrs["data-ralts-bind"] = String(bindings.length);
    if (enable) attrs.disabled = true;
    bindings.push({ tag, ref, events, enable });
  }
  return jsx(tag, attrs);
}

export function prepare(component: Component, props: Props) {
  const bindings: Binding[] = [];
  function walk(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(walk);
    if (!isNode(value)) {
      if (value && typeof value === "object") throw Error("Client components must render synchronously.");
      return value;
    }
    const { type, props } = value;
    if (typeof type === "function") {
      if (clientKey in type || Object.keys(props).some(key => key.startsWith("client:"))) {
        throw Error("Use one client boundary per tree. Compose plain helpers inside it.");
      }
      return walk(type(props));
    }
    const node = native(type, props, bindings);
    node.props.children = walk(props.children);
    return node;
  }
  const node = walk(component(props));
  if (!isNode(node)) throw Error("A client component needs one native root element.");
  return { node, bindings };
}
