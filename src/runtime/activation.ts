// The build records a trigger per instance. The browser imports only the triggers it uses.
export const modes = ["load", "visible", "idle", "interaction", "media", "only"] as const;
export type Mode = typeof modes[number];

// Zero or one activation policy. A media trigger carries the query itself.
export type Directives = {
  [Policy in Mode]: {
    [K in Mode as `client:${K}`]?: K extends Policy ? K extends "media" ? string : true : never
  }
}[Mode];

export function directive(input: Record<string, unknown>) {
  const keys = Object.keys(input).filter(key => key.startsWith("client:"));
  const attrs: Record<string, string> = {};
  if (!keys.length) return { props: input, attrs };
  const [key] = keys;
  const mode = key.slice(7) as Mode;
  if (keys.length !== 1 || !modes.includes(mode)) throw Error("Expected one client directive, got " + keys.join(", "));
  const { [key]: value, ...props } = input;
  if (mode === "media") {
    if (typeof value !== "string" || !value.trim()) throw Error("client:media needs a media query.");
    attrs["data-ralts-media"] = value;
  } else if (value !== true) throw Error("Use " + key + " without a value.");
  if (mode !== "load") attrs["data-ralts-when"] = mode;
  return { props, attrs };
}

export type Trigger = (root: HTMLElement, start: () => void) => () => void;

export const visible: Trigger = (root, start) => {
  if (typeof IntersectionObserver === "undefined") return idle(root, start);
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) start();
  }, { rootMargin: "400px" });
  observer.observe(root);
  return () => observer.disconnect();
};

export const idle: Trigger = (_, start) => {
  if (typeof requestIdleCallback === "function") {
    const token = requestIdleCallback(start, { timeout: 2000 });
    return () => cancelIdleCallback(token);
  }
  const token = setTimeout(start, 100);
  return () => clearTimeout(token);
};

export const media: Trigger = (root, start) => {
  const query = window.matchMedia(root.getAttribute("data-ralts-media")!);
  const check = () => { if (query.matches) start(); };
  query.addEventListener("change", check);
  check();
  return () => query.removeEventListener("change", check);
};

export const interaction: Trigger = (root, start) => {
  // Disabled fields cannot receive focus. Offer an explicit keyboard and
  // touch target without intercepting, cancelling or replaying native events.
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("data-ralts-activate", "");
  button.textContent = "Activate component";
  button.addEventListener("click", start);
  root.before(button);
  const events = ["pointerenter", "pointerdown", "focusin", "click"];
  const options = { capture: true };
  for (const type of events) root.addEventListener(type, start, options);
  return () => {
    button.removeEventListener("click", start);
    button.remove();
    for (const type of events) root.removeEventListener(type, start, options);
  };
};
