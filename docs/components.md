# Components, state and cleanup

[Home](../README.md) · [First site](getting-started.md) · [API](reference.md)

The useful question is **when does this code need to run?** A heading read from a file needs Node once. A button needs a browser listener. A chart might need a large library only after it scrolls into view.

## Decide what crosses the boundary

| Work | Where to put it | What the browser receives |
| --- | --- | --- |
| Read files, fetch public content, render navigation | An ordinary page or async component | The resulting HTML |
| A button, slider or form | An exported synchronous function with `"use client"` | HTML, public props and code for that component |
| A browser API such as `ResizeObserver` | A `useMount` callback | Initial HTML followed by browser setup |
| An element that cannot render without `window` | A component invoked with `client:only` | An empty wrapper and browser code |

Use a small component boundary around the interactive element and the output it changes. Keep the document, headings and prose outside. A component can call synchronous helpers that return TSX. Compose separate client roots as siblings from a build-time parent. Nesting one marked client inside another is rejected.

The compiler recognizes project-local TSX and loader output. Use a top-level `export function Name(...)`, a named default function, or an exported variable initialized with a function. Put `"use client"` first in its body. A file-level directive, a type annotation on its own or a directive on an ordinary component will not mark it.

## Choose when to activate

Use at most one directive on each instance. All modes except `client:only` produce their initial UI during the build.

| Invocation | When the browser acts | Good fit |
| --- | --- | --- |
| `<Counter />` or `<Counter client:load />` | Evaluating the page module | A control visible immediately |
| `<Chart client:visible />` | Enters a 400 px viewport margin. Falls back to idle if observation is unavailable | A diagram below an article |
| `<Search client:idle />` | Idle callback with a 2 s timeout, or a 200 ms timer fallback | Secondary controls |
| `<Lab client:interaction />` | Pointer entry, pointer down, focus, click or the generated **Activate component** button | An expensive optional tool |
| `<MapView client:media="(min-width: 700px)" />` | The query first matches | A wide-screen enhancement |
| `<Viewport client:only />` | Page module evaluates and renders into a placeholder | Browser-only rendering |

Activation happens once per connected instance. Leaving the viewport or narrowing a window will not undo it. An eager sibling can already have downloaded the same code. Check the route's [byte report](build.md#read-the-byte-report) before relying on deferral for a size reduction.

For `client:interaction`, the activation event is **not replayed**. A reader may need to activate the component and then operate it. Use the default for actions that must respond on the first click. Test keyboard navigation. The framework adds an explicit activation button because disabled controls cannot receive focus.

## Keep the initial tree predictable

For a normal client component the build and browser must produce the same binding order and element tags. The browser uses the existing markup. It does not reconcile text or redraw the tree. Return one native root. Render a deterministic initial value, then start time-dependent or viewport-dependent work in a mount callback.

Pass plain JSON values. A string URL, a numeric ID or an array of coordinates works. Convert dates to strings. Omit absent optional fields. Functions, DOM nodes, `undefined`, non-finite numbers, class instances, JSX children and cyclic objects cannot cross the boundary. Treat everything rendered or passed as a prop as public. Keep build credentials and server-only imports out of the client module.

For `client:only` the build skips the function body but still evaluates its module. A browser-only dependency with top-level side effects belongs behind a dynamic import in the browser. Provide useful surrounding text for readers with JavaScript disabled.

## Choose how updates propagate

**One event and one output.** Use a local variable and a typed ref, as in the [line counter](getting-started.md#4-add-a-client-component). Native event handlers receive the browser event. In `onInput={event => ...}` on an input, `event.currentTarget` has type `HTMLInputElement`.

**Several update sources.** Import state from `ralts/state` when you want to centralize updates. This example uses one effect to handle both the slider and a reset button.

**`components/Address.tsx`**

```tsx
import { ref } from "ralts"
import { useEffect, useState } from "ralts/state"

export function Address() {
  "use client"
  const [address, setAddress] = useState(192)
  const field = ref<HTMLInputElement>()
  const line = ref<HTMLOutputElement>()

  useEffect(() => {
    const value = address()
    field.current.value = String(value)
    line.current.value = String(Math.floor(value / 64))
  })

  return <section>
    <label>Byte address
      <input ref={field} type="range" min="0" max="4096" step="64" value={address()}
        onInput={event => {
          const next = event.currentTarget.valueAsNumber
          if (Number.isFinite(next)) setAddress(next)
        }} />
    </label>
    <button type="button" onClick={() => { setAddress(192) }}>Reset</button>
    <output ref={line}>{Math.floor(address() / 64)}</output>
  </section>
}
```

The expression in JSX sets an initial value. Reading `address()` inside the effect subscribes it to changes. Setters update the getter immediately. Notifications batch in a microtask and skip equal values using `Object.is`. Only synchronous reads during the current effect execution are tracked. Return a cleanup function to release work before a rerun or disposal.

## Own external resources

**`components/Width.tsx`**

```tsx
import { ref, useMount } from "ralts"

export function Width() {
  "use client"
  const region = ref<HTMLElement>()
  const width = ref<HTMLOutputElement>()

  useMount(() => {
    const observer = new ResizeObserver(([entry]) => {
      width.current.value = String(Math.round(entry.contentRect.width))
    })
    observer.observe(region.current)
    return () => observer.disconnect()
  })

  return <section ref={region}>
    Content width in pixels <output ref={width}>—</output>
  </section>
}
```

Read refs in handlers, mount callbacks and effects. Each ref binds to one element. Register hooks synchronously while the instance is being created. Ralts releases resources when a root leaves the document. A move within the document that leaves the root connected keeps its state.

For asynchronous setup, return a synchronous disposer immediately. Track whether disposal happened before an import finished and skip initialization in that case. If a library manages its own DOM, give it an empty element and let it own that subtree. Keep the nodes Ralts uses for refs and listeners in place.

See the [working counter](../examples/site/components/Counter.tsx), the [address inspector](../examples/site/components/Inspector.tsx) and the [browser tests](../tests/browser.mjs) for complete examples.
