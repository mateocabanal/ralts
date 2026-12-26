import { ref } from "ralts";

export function Layers() {
  "use client";
  const stack = ref<HTMLDivElement>();
  const output = ref<HTMLOutputElement>();
  const minus = ref<HTMLButtonElement>();
  const plus = ref<HTMLButtonElement>();
  let count = 3;
  const limit = 5;

  function change(step: number) {
    count = Math.max(1, Math.min(limit, count + step));
    stack.current.dataset.count = String(count);
    output.current.value = count + (count === 1 ? " layer" : " layers");
    minus.current.disabled = count === 1;
    plus.current.disabled = count === limit;
  }

  return <section aria-label="Layer counter">
    <div aria-hidden="true" class="stack" ref={stack} data-count={count}>
      {Array.from({ length: limit }, (_, i) => <span style={"--i:" + i} />)}
    </div>
    <div class="controls">
      <button ref={minus} type="button" aria-label="Remove layer" onClick={() => change(-1)}>−</button>
      <output ref={output}>{count} layers</output>
      <button ref={plus} type="button" aria-label="Add layer" onClick={() => change(1)}>+</button>
    </div>
  </section>;
}
