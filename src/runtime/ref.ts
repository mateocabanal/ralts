export interface Ref<T extends Element> { readonly current: T }
const elements = new WeakMap<object, Element>();

export function ref<T extends Element = HTMLOutputElement>(): Ref<T> {
  return {
    get current() {
      const target = elements.get(this);
      if (!target) throw new Error("Read ref.current in useMount, an effect, or an event handler.");
      return target as T;
    },
  };
}

export function bindRef(handle: object, target: Element) {
  if (elements.has(handle)) throw new Error("A ref can bind to only one element.");
  elements.set(handle, target);
  return () => { elements.delete(handle); };
}
