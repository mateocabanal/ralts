import type { VNode } from "./jsx-runtime.js";

/** Values that can appear inside an HTML element. */
export type Child = VNode | string | number | boolean | null | undefined | readonly Child[];

/** Ordinary functions can await work while the page is being built. */
export type Component<P extends object = {}> = (props: P) => Child | Promise<Child>;

export interface PageContext {
  /** Absolute project directory, for build-time reads. */
  readonly root: string;
  /** Deployment prefix, including the trailing slash. */
  readonly base: string;
}

export type Page = (context: PageContext) => VNode | Promise<VNode>;

// Map over the author's shape so interfaces, optional fields, tuples and
// readonly arrays keep their names and modifiers. Validate actual values at build time.
type Data<T> = T extends string | number | boolean | null ? T
  : T extends VNode | ((...args: never[]) => unknown) ? never
  : T extends object ? { [K in keyof T]: Data<T[K]> } : never;

/** A synchronous component with serializable input. Keep "use client" in the body. */
export type ClientComponent<P extends object = {}> = (props: Data<P>) => VNode;
