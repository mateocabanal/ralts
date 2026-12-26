import { noop, type Cleanup } from "./lifecycle.js";
import type { Trigger } from "./activation.js";

type Attach = (el: HTMLElement) => Cleanup | Promise<Cleanup>;
const active = new Map<HTMLElement, Cleanup>();
let observer: MutationObserver | undefined;

function release(all = false) {
  for (const [root, dispose] of active) {
    if (!all && root.isConnected) continue;
    active.delete(root);
    try { dispose(); } catch (error) { reportError(error); }
  }
  if (!active.size) {
    observer?.disconnect();
    observer = undefined;
    window.removeEventListener("pagehide", leave);
  }
}
function leave(event: PageTransitionEvent) {
  if (!event.persisted) release(true);
}

// One observer per document. A root can disappear while its chunk is in flight.
export function start(id: string, attach: Attach, trigger?: Trigger) {
  if (!observer) {
    observer = new MutationObserver(() => release());
    observer.observe(document, { childList: true, subtree: true });
    window.addEventListener("pagehide", leave);
  }
  for (const root of document.querySelectorAll<HTMLElement>('[data-ralts-root="' + id + '"]')) {
    if (active.has(root)) continue;
    let started = false;
    let stop = noop;
    let cancel = noop;
    active.set(root, () => { cancel(); stop(); });
    const run = async () => {
      if (started || !root.isConnected || !active.has(root)) return;
      started = true;
      try {
        stop = await attach(root);
        cancel();
        cancel = noop;
        if (!active.has(root)) stop();
      } catch (error) {
        started = false;
        if (active.has(root)) reportError(error);
      }
    };
    if (trigger) cancel = trigger(root, run);
    else void run();
  }
}
