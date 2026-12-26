import { currentScope, noop, track, useMount, type Cleanup } from "./lifecycle.js";

// Components run once per root. Effects subscribe only to the signals they read.
const REACTIVE: unique symbol = /* @__PURE__ */ Symbol.for("ralts.reactive");

type SignalState<T> = {
  value: T;
  subscribers: Set<() => void>;
};

/** The read function of a signal; see the section header. */
export type Reactive<T> = (() => T) & { readonly [REACTIVE]: SignalState<T> };
export type Setter<T> = (next: T | ((previous: T) => T)) => void;

/** Reads register here while an effect or reactive block runs. */
let tracking: Set<Reactive<unknown>> | undefined;

const pendingSignals = /* @__PURE__ */ new Set<SignalState<unknown>>();
const pendingEffects = /* @__PURE__ */ new Set<Effect>();
let flushScheduled = false;
let flushing = false;

function schedule(): void {
  if (flushScheduled || flushing) return;
  flushScheduled = true;
  queueMicrotask(() => {
    flushScheduled = false;
    drain();
  });
}

function drain(): void {
  flushing = true;
  let cycles = 0;
  try {
    while (pendingSignals.size || pendingEffects.size) {
      if (++cycles > 100) {
        pendingSignals.clear();
        pendingEffects.clear();
        reportError(new Error("Reactive update did not settle."));
        break;
      }
      const signals = Array.from(pendingSignals);
      pendingSignals.clear();
      for (const state of signals) {
        for (const notify of Array.from(state.subscribers)) {
          try {
            notify();
          } catch (error) {
            reportError(error);
          }
        }
      }
      const effects = Array.from(pendingEffects);
      pendingEffects.clear();
      for (const effect of effects) {
        if (effect.disposed) continue;
        try {
          runEffect(effect);
        } catch (error) {
          reportError(error);
        }
      }
    }
  } finally {
    flushing = false;
  }
}

type Effect = {
  fn: () => void | Cleanup;
  dependencies: Set<Reactive<unknown>>;
  cleanups: Cleanup[];
  disposed: boolean;
  wake: () => void;
};

function drainCleanups(effect: Effect): void {
  while (effect.cleanups.length) {
    try {
      effect.cleanups.pop()!();
    } catch (error) {
      reportError(error);
    }
  }
}

function detach(effect: Effect): void {
  for (const read of effect.dependencies) read[REACTIVE].subscribers.delete(effect.wake);
  effect.dependencies = new Set();
}

function runEffect(effect: Effect): void {
  drainCleanups(effect);
  detach(effect);
  const outer = tracking;
  tracking = effect.dependencies;
  try {
    const cleanup = effect.fn();
    if (typeof cleanup === "function") effect.cleanups.push(cleanup);
  } finally {
    tracking = outer;
  }
  for (const read of effect.dependencies) read[REACTIVE].subscribers.add(effect.wake);
}

/** Read the getter inside an effect to track it. State writes batch in a microtask. */
export function useState<T>(initial: T | (() => T)): [Reactive<T>, Setter<T>] {
  const state: SignalState<T> = {
    value: typeof initial === "function" ? (initial as () => T)() : initial,
    subscribers: new Set(),
  };
  const get = (() => {
    tracking?.add(get);
    return state.value;
  }) as Reactive<T>;
  Object.defineProperty(get, REACTIVE, { value: state });
  Object.defineProperty(get, "toString", { value: () => String(state.value) });
  const set: Setter<T> = next => {
    const value = typeof next === "function" ? (next as (previous: T) => T)(state.value) : next;
    if (Object.is(value, state.value)) return;
    state.value = value;
    // A subscriber that first mounts after this write already sees its value.
    // A running effect subscribes only when its synchronous setup finishes.
    if (!state.subscribers.size && !tracking?.has(get)) return;
    pendingSignals.add(state);
    schedule();
  };
  return [get, set];
}

/** Run `fn` after binding refs, and again whenever a signal it read changes; the cleanup
 *  returned by `fn` runs before each re-run. Disposes with the surrounding
 *  mount. Returns a stop for explicit disposal. */
export function useEffect(fn: () => void | Cleanup): Cleanup {
  if (!currentScope()) return noop;
  const effect: Effect = {
    fn,
    dependencies: new Set(),
    cleanups: [],
    disposed: false,
    wake: () => {
      pendingEffects.add(effect);
      schedule();
    },
  };
  useMount(() => { if (!effect.disposed) runEffect(effect); });
  return track(() => {
    effect.disposed = true;
    detach(effect);
    drainCleanups(effect);
  });
}
