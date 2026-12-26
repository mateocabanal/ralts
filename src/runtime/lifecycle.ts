export type Cleanup = () => void;
type Mount = () => void | Cleanup;
export const noop = () => {};
type Scope = { start: Mount[]; stop: Cleanup[] };
let scope: Scope | undefined;
export function currentScope() { return scope; }

export function track(fn: Cleanup) {
  let active = true;
  const dispose = () => {
    if (!active) return;
    active = false;
    fn();
  };
  scope?.stop.push(dispose);
  return dispose;
}

/** Run once after binding refs. A returned disposer belongs to this instance. */
export function useMount(fn: Mount) {
  scope?.start.push(fn);
}

export function useUnmount(fn: Cleanup) {
  return scope ? track(fn) : noop;
}

export function instance(attach: () => void) {
  const parent = scope;
  const local: Scope = { start: [], stop: [] };
  scope = local;
  const dispose = () => {
    while (local.stop.length) {
      try { local.stop.pop()!(); } catch (error) { reportError(error); }
    }
  };
  try {
    attach();
    for (const fn of local.start) {
      const stop = fn();
      if (typeof stop === "function") track(stop);
    }
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  } finally {
    scope = parent;
  }
}
