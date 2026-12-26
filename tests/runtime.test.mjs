import assert from "node:assert/strict";
import { test } from "node:test";
import { useState, useEffect } from "ralts/state";
import { useMount, useUnmount } from "ralts";
import { instance } from "../dist/runtime/lifecycle.js";
import { isolate } from "../dist/compiler/split.js";

test("a render installs effects after binding, batches writes and disposes once", async () => {
  const log = [];
  const [count, set] = useState(3);
  useMount(() => { throw Error("executed during build"); });
  useEffect(() => { throw Error("executed during build"); });
  const stop = instance(() => {
    useMount(() => { log.push("mounted"); });
    useUnmount(() => log.push("gone"));
    useEffect(() => {
      const n = count();
      log.push(n);
      return () => { log.push(-n); };
    });
    log.push("bound");
  });
  set(4); set(x=>x+1);
  await Promise.resolve();
  stop(); stop();
  set(9);
  await Promise.resolve();
  assert.deepEqual(log, ["bound","mounted",3,-3,5,-5,"gone"]);
});

test("failed mount tears down earlier registrations", () => {
  let cleaned = 0;
  assert.throws(()=>instance(()=>{
    useUnmount(()=>cleaned++);
    useMount(()=>{ throw Error("mount failed"); });
  }), /mount failed/);
  assert.equal(cleaned,1);
});

test("export splitting preserves shared state and dependencies", () => {
  const a = "export function A(){return 1}";
  const b = "export const B = () => 2";
  assert.equal(isolate(a+"\n"+b, "A", "demo.tsx"), a);
  assert.equal(isolate("let shared = 0;" + a+b, "A", "demo.tsx"), undefined);
  assert.equal(isolate("export function A(){return B()}"+b, "A", "demo.tsx"), undefined);
});
