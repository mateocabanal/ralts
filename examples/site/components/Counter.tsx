import { ref } from "ralts";

export function Counter({ start }: { start: number }) {
  "use client";
  const output = ref<HTMLOutputElement>();
  let lines = start;
  return <section>
    <button onClick={() => { output.current.value = String(++lines); }}>+64 bytes</button>
    <span><output ref={output}>{start}</output> lines</span>
  </section>;
}
