import { instance, useUnmount } from "./lifecycle.js";
import { bindRef } from "./ref.js";
import { prepare, type Binding } from "./tree.js";
import type { Component } from "../jsx-runtime.js";

export function props(root: Element) {
  return JSON.parse(decodeURIComponent(root.getAttribute("data-ralts-props") ?? "{}"));
}

export function connect(root: Element, bindings: Binding[]) {
  const elements = [root, ...root.querySelectorAll("[data-ralts-bind]")]
    .filter(el => el.hasAttribute("data-ralts-bind"));
  if (elements.length !== bindings.length || elements.some((el, i) =>
    el.getAttribute("data-ralts-bind") !== String(i) || el.localName !== bindings[i].tag)) {
    throw Error("Build and browser rendered different controls.");
  }
  elements.forEach((el, i) => {
    const { ref, events, enable } = bindings[i];
    if (ref) useUnmount(bindRef(ref, el));
    for (const [name, fn] of events) {
      el.addEventListener(name, fn);
      useUnmount(() => el.removeEventListener(name, fn));
    }
    if (enable) {
      el.removeAttribute("disabled");
      useUnmount(() => el.setAttribute("disabled", ""));
    }
  });
}

export function mount(root: HTMLElement, component: Component) {
  return instance(() => connect(root, prepare(component, props(root)).bindings));
}
