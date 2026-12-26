import { ref } from "ralts";
import { useEffect, useState } from "ralts/state";

export function Inspector() {
  "use client";
  const [address, setAddress] = useState(192);
  const line = ref<HTMLOutputElement>();
  useEffect(() => {
    line.current.value = String(Math.floor(address() / 64));
  });
  return <section>
    <label>Byte address <input type="number" min="0" value={address()}
      onInput={event => setAddress(Number(event.currentTarget.value))} /></label>
    <span>Line <output ref={line}>{Math.floor(address() / 64)}</output></span>
  </section>;
}
