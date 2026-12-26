import { ref, useMount, type Page, type PageContext, type ClientComponent, type Component, type Child } from "ralts";
import { useState } from "ralts/state";
import { build, type Config, type Loader, type BuildResult } from "ralts/build";

interface Props { start: number; labels?: readonly string[] }
const Counter: ClientComponent<Props> = ({ start, labels }) => {
  "use client";
  const output = ref<HTMLOutputElement>();
  const [count, set] = useState(start);
  useMount(() => { output.current.value = String(count()); });
  return <section data-count={count()} aria-label={labels?.[0]}>
    <button onClick={e => {
      e.currentTarget.disabled = true;
      set(n => n + 1);
    }}>step</button>
    <output ref={output}>{count()}</output>
  </section>;
};

const Wrap: Component<{children: Child}> = async ({children}) => <main>{children}</main>;
const Home: Page = async ({root,base}) =>
  <html><head><title>{root}</title></head><body><Wrap>
    <a href={base}>Home</a>
    <Counter start={1} client:visible />
    <Counter start={2} client:media="(min-width: 700px)" />
  </Wrap></body></html>;
const context: PageContext = {root: ".", base: "/"};
Home(context);
<input onInput={e => e.currentTarget.valueAsNumber.toFixed()} onKeyDown={e => e.key.toLowerCase()}/>;
<canvas onPointerDown={e => e.currentTarget.getContext("2d")?.moveTo(e.offsetX, e.offsetY)}/>;
<form onSubmit={e => e.preventDefault()} />;
<video controls muted />;
const cb = (e: Event) => e.preventDefault();
<button onClick={cb} />;

declare module "ralts/jsx-runtime" {
  namespace JSX {
    interface IntrinsicElements {
      "my-badge": { status: "ready" | "waiting" };
    }
  }
}
<my-badge status="ready" />;
// @ts-expect-error custom elements retain their own constraints
<my-badge status="missing" />;

// @ts-expect-error missing required prop
<Counter />;
// @ts-expect-error props are checked at the call site
<Counter start="2" />;
// @ts-expect-error each instance accepts a single activation directive
<Counter start={0} client:load client:visible />;
// @ts-expect-error a media query is a string
<Counter start={0} client:media />;
// @ts-expect-error flags only accept true
<Counter start={0} client:idle={false} />;
// @ts-expect-error native elements do not support activation directives
<div client:visible />;
// @ts-expect-error use the element that the ref points to
<input ref={ref<HTMLButtonElement>()} />;
// @ts-expect-error click events do not have keyboard fields
<button onClick={e => e.key.toLowerCase()} />;
// @ts-expect-error the input value is a string
<input onInput={e => e.currentTarget.value.toFixed()} />;
// @ts-expect-error misspelled native attribute
<input disbaled />;
// @ts-expect-error wrong element for href
<button href="/home" />;
// @ts-expect-error boolean attributes require a boolean
<button disabled="false"/>;
// @ts-expect-error invalid DOM event
<div onClik={cb} />;
// @ts-expect-error void elements have no children
<img src="photo.png">caption</img>;
// @ts-expect-error arbitrary objects cannot be rendered
<div>{{ count: 2 }}</div>;
// @ts-expect-error client components are synchronous
const Slow: ClientComponent = async () => <main/>;
// @ts-expect-error a page must return an element
const InvalidPage: Page = () => "hello";
declare const WithCallback: ClientComponent<{options: {send: () => void}}>;
// @ts-expect-error functions cannot be passed across a JSON boundary
<WithCallback options={{send: () => {}}} />;
declare const WithDate: ClientComponent<{date: Date}>;
// @ts-expect-error dates should be serialized explicitly
<WithDate date={new Date()}/>;

const note: Loader = async (text, file) => text + file;
const config = { base: "/demo/", loaders: { ".note": note }, budgets: { initial: 1024 } } satisfies Config;
const built: Promise<BuildResult> = build(config);
// @ts-expect-error extension keys must include the dot
build({loaders: { note }});
// @ts-expect-error no loader may return arbitrary data
build({loaders: { ".other": () => ({}) }});
// @ts-expect-error base paths need both slash delimiters
build({base: "demo"});
// @ts-expect-error budgets count bytes
build({budgets: {deferred:"1 KiB"}});
// @ts-expect-error unknown activation directive
<Counter start={0} client:later />;
// @ts-expect-error JSX attributes are checked against the actual element
<div checked />;
// @ts-expect-error signal setters preserve the type of the initial state
useState(42)[1]("42");
