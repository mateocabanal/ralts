import { instance, useUnmount } from "./lifecycle.js";
import { connect, props } from "./bind.js";
import { isNode, prepare } from "./tree.js";
import type { Component } from "../jsx-runtime.js";

// This path is included only for a browser-only root.
function append(parent: Element, child: unknown) {
  if (Array.isArray(child)) return child.forEach(value => append(parent, value));
  if (child == null || typeof child === "boolean") return;
  if (typeof child === "string" || typeof child === "number") return parent.append(String(child));
  if (!isNode(child) || typeof child.type !== "string") throw Error("Invalid browser-only child.");
  const el = document.createElement(child.type);
  for (const [name, value] of Object.entries(child.props)) {
    if (name === "children") append(el, value);
    else if (value !== false) {
      const key = name === "className" ? "class" : name === "htmlFor" ? "for" : name;
      el.setAttribute(key, value === true ? "" : String(value));
    }
  }
  parent.append(el);
}

export function mountOnly(root: HTMLElement, component: Component) {
  return instance(() => {
    const { node, bindings } = prepare(component, props(root));
    useUnmount(() => root.replaceChildren());
    append(root, node);
    connect(root, bindings);
  });
}
