import type { Child } from "./types.js";
import type { Ref } from "./runtime/ref.js";

/** Native event with the element the listener was attached to. */
export type Handler<T extends Element, E extends Event> =
  (event: E & { readonly currentTarget: T }) => void;

// Lowercasing a JSX event name gives the native event listened for at runtime.
type CompoundEvent =
  | "KeyDown" | "KeyPress" | "KeyUp" | "DblClick" | "BeforeInput"
  | "FocusIn" | "FocusOut" | "ContextMenu" | "Wheel" | "FormData"
  | `${"Mouse" | "Pointer"}${"Down" | "Up" | "Enter" | "Leave" | "Move" | "Over" | "Out"}`
  | `Touch${"Start" | "End" | "Cancel" | "Move"}`
  | `Drag${"Start" | "End" | "Enter" | "Exit" | "Leave" | "Over"}`
  | `Composition${"Start" | "End" | "Update"}`
  | `${"Transition" | "Animation"}${"Start" | "End" | "Cancel" | "Iteration" | "Run"}`
  | "GotPointerCapture" | "LostPointerCapture" | "PointerCancel";
type Events<T extends Element> = {
  [K in Capitalize<keyof HTMLElementEventMap> | CompoundEvent as
    Lowercase<K> extends keyof HTMLElementEventMap ? `on${K}` : never]?:
    Handler<T, HTMLElementEventMap[Lowercase<K> & keyof HTMLElementEventMap]>
};

type Attribute = string | number | boolean;
type Common = {
  class?: string;
  for?: string;
  style?: string;
  role?: string;
  slot?: string;
  tabindex?: number;
  autofocus?: boolean;
  contenteditable?: "true" | "false" | "plaintext-only";
  spellcheck?: "true" | "false";
  [name: `data-${string}`]: Attribute | undefined;
  [name: `aria-${string}`]: string | number | undefined;
};

type Overrides = {
  button: { type?: "button" | "submit" | "reset"; value?: string | number };
  input: { min?: string | number; max?: string | number; step?: number | string; value?: string | number };
  option: { value?: string | number };
  form: { acceptCharset?: string };
  meta: { charset?: string; "http-equiv"?: string };
  label: { htmlFor?: string };
  textarea: { value?: string };
  script: { async?: boolean };
  link: { as?: string };
};
type VoidTag = "area" | "base" | "br" | "col" | "embed" | "hr" | "img" | "input"
  | "link" | "meta" | "param" | "source" | "track" | "wbr";

// Use lib.dom for element-specific primitive properties. Exclude DOM tree
// operations and leave explicit overrides for the HTML spelling or value type.
type DOMProps<T> = {
  [K in keyof T as K extends "innerHTML" | "outerHTML" | "innerText" | "outerText" | "textContent"
    ? never : NonNullable<T[K]> extends Attribute ? K : never]?: NonNullable<T[K]>
};
type Native<Tag extends keyof HTMLElementTagNameMap, T extends HTMLElement = HTMLElementTagNameMap[Tag],
  Extra = Tag extends keyof Overrides ? Overrides[Tag] : {}> =
  Omit<DOMProps<T>, keyof Common | keyof Extra> & Common & Extra & Events<T> & {
    ref?: Ref<T>;
    children?: Tag extends VoidTag ? never : Child;
  };
export type NativeElements = { [Tag in keyof HTMLElementTagNameMap]: Native<Tag> };
