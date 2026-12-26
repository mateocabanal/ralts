import assert from "node:assert/strict";
import type { Browser, Page, CDPSession } from "playwright-core";
import { cases, starts, misses, type Case } from "./fixture.ts";
import { hash, transfers, type Site } from "./server.ts";

export const viewport = { width: 390, height: 844 };
export const profile = {
  latency: 80,
  downloadThroughput: 1250000,
  uploadThroughput: 500000,
  offline: false,
};
export const cpu = 4;
function monitor(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("requestfailed", (req) => errors.push(req.url() + " " + req.failure()?.errorText));
  page.on("response", (res) => {
    if (!res.ok()) errors.push(res.url() + " " + res.status());
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 220));
  });
  page.setDefaultTimeout(10000);
  return errors;
}

export async function fingerprint(page: Page) {
  const spec = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>("main,main :is(h1,small,h2,p,button,output,input,label)"),
    ].map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [
        el.tagName,
        el.tagName === "MAIN" ? "" : el.innerText.trim(),
        x,
        y,
        width,
        height,
        el instanceof HTMLInputElement ? el.value : "",
      ];
    }),
  );
  return { hash: hash(JSON.stringify(spec)), spec };
}
async function checkControls(page: Page, route: Case, disabled: boolean) {
  const inputs = await page
    .locator("main section button")
    .evaluateAll((buttons) => buttons.map((el) => (el as HTMLButtonElement).disabled));
  assert.deepEqual(
    inputs,
    starts(route).map(() => disabled),
  );
  assert.deepEqual(await page.locator("main section output").allTextContents(), starts(route).map(String));
  if (route === "mixed") {
    assert.ok(await page.locator("aside input").isDisabled());
    assert.equal(await page.locator("aside input").inputValue(), "16");
  }
}
async function pixels(page: Page) {
  // Tall screenshots can catch Chrome between raster passes. Require two equal frames.
  let prev = "";
  for (let i = 0; i < 5; i++) {
    const current = hash(await page.screenshot({ fullPage: true }));
    if (current === prev) return current;
    prev = current;
  }
  throw Error("Screenshot did not stabilize");
}
export async function staticCheck(browser: Browser, site: Site, route: Case) {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport });
  const errors = monitor(page);
  try {
    await page.goto(site.url + "/" + route + "/");
    await checkControls(page, route, true);
    const fp = await fingerprint(page);
    const screenshot = await pixels(page);
    // Chrome blocks script preloads when JS is explicitly disabled.
    assert.deepEqual(
      errors.filter((message) => !message.endsWith(".js csp")),
      [],
    );
    return { ...fp, screenshot };
  } finally {
    await page.close();
  }
}

async function observe(page: Page, route: Case) {
  await page.addInitScript((n) => {
    const marks = { enabled: 0, slider: 0, lcp: 0, long: 0 };
    (window as any).__bench = marks;
    new PerformanceObserver((items) => {
      for (const entry of items.getEntries()) marks.lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((items) => {
      for (const entry of items.getEntries()) marks.long += Math.max(0, entry.duration - 50);
    }).observe({ type: "longtask", buffered: true });
    if (!n) return;
    const listener = new MutationObserver(() => {
      if (!marks.enabled && document.querySelectorAll("main section button:enabled").length === n)
        marks.enabled = performance.now();
      if (!marks.slider && document.querySelector("aside input:enabled")) marks.slider = performance.now();
    });
    listener.observe(document, { subtree: true, attributes: true, attributeFilter: ["disabled"] });
  }, cases[route]);
}
async function runBurst(page: Page, route: Case) {
  const n = cases[route];
  // Measure one same-task burst to the final correct DOM mutation. No protocol round trips.
  const ms = await page.evaluate(async () => {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>("main section button")];
    const outputs = [...document.querySelectorAll<HTMLOutputElement>("main section output")];
    const expected = outputs.map((el) => String(Number(el.value) + 1));
    const start = performance.now();
    for (const b of buttons) b.click();
    if (outputs.every((el, i) => el.value === expected[i])) return performance.now() - start;
    return await new Promise<number>((resolve, reject) => {
      const observer = new MutationObserver(() => {
        if (outputs.every((el, i) => el.value === expected[i])) {
          observer.disconnect();
          clearTimeout(timer);
          resolve(performance.now() - start);
        }
      });
      const timer = setTimeout(() => {
        observer.disconnect();
        reject(Error("burst timeout"));
      }, 3000);
      observer.observe(document.querySelector("main")!, {
        subtree: true,
        characterData: true,
        childList: true,
      });
    });
  });
  assert.deepEqual(
    await page.locator("main section output").allTextContents(),
    starts(route).map((n) => String(n + 1)),
  );
  if (n === 2) {
    await page.locator("main section button").first().press("Enter");
    await page.waitForFunction(() => document.querySelector("section output")!.textContent === "4");
    assert.deepEqual(await page.locator("section output").allTextContents(), ["4", "1"]);
  }
  return ms;
}
async function sample(
  page: Page,
  cdp: CDPSession,
  site: Site,
  route: Case,
  warm: boolean,
  verify: boolean,
) {
  site.requests.length = 0;
  await page.goto(site.url + "/" + route + "/", { waitUntil: "load" });
  if (cases[route]) await page.waitForFunction(() => (window as any).__bench.enabled > 0);
  await page.waitForTimeout(220);
  const metrics = (await cdp.send("Performance.getMetrics")).metrics;
  const metric = (name: string) => (metrics.find((m) => m.name === name)?.value ?? 0) * 1000;
  const perf = await page.evaluate(() => {
    const b = (window as any).__bench;
    const js = [...document.scripts]
      .filter((s) => !s.src)
      .reduce((n, s) => n + new TextEncoder().encode(s.textContent || "").length, 0);
    return {
      ready: b.enabled || null,
      fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
      lcp: b.lcp || null,
      blocking: b.long,
      inline: js,
      nodes: document.querySelectorAll("*").length,
      timing: performance.getEntriesByType("resource").map((r) => {
        const t = r as PerformanceResourceTiming;
        return [
          new URL(t.name).pathname,
          Math.round(t.startTime),
          Math.round(t.responseEnd),
          t.transferSize > 0,
        ];
      }),
    };
  });
  assert.ok(perf.fcp, "missing paint");
  const initial = transfers(site.requests);
  const paths = site.requests.map((x) => x.path);
  assert.ok(initial.html > 0);
  await checkControls(page, route, false);
  const fp = verify ? await fingerprint(page) : null;
  const screenshot = verify ? await pixels(page) : null;
  const burst = cases[route] ? await runBurst(page, route) : null;
  let activate = null;
  if (route === "mixed") {
    const start = await page.evaluate(() => {
      const t = performance.now();
      document.querySelector("aside")!.scrollIntoView();
      return t;
    });
    await page.waitForFunction(() => (window as any).__bench.slider > 0);
    activate = (await page.evaluate(() => (window as any).__bench.slider)) - start;
    const input = page.locator("aside input");
    for (const sets of [17, 31]) {
      await input.fill(String(sets));
      await page.waitForFunction(
        (text) => document.querySelector("aside output")!.textContent === text,
        String(misses(sets)),
      );
    }
  }
  const total = transfers(site.requests);
  if (!warm && route === "mixed") assert.ok(total.trace, "trace chunk never transferred");
  return {
    ...perf,
    script: metric("ScriptDuration"),
    task: metric("TaskDuration"),
    initial,
    total,
    activate,
    burst,
    paths,
    fp,
    screenshot,
    files: site.requests.slice(),
  };
}

export async function pair(browser: Browser, site: Site, route: Case, verify: boolean, alsoWarm = true) {
  const page = await browser.newPage({ viewport });
  const errors = monitor(page);
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", profile);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await cdp.send("Performance.enable");
    await observe(page, route);
    const cold = await sample(page, cdp, site, route, false, verify);
    let warm;
    if (alsoWarm) {
      await page.goto("about:blank");
      await cdp.send("Performance.disable");
      await cdp.send("Performance.enable");
      warm = await sample(page, cdp, site, route, true, false);
    }
    assert.deepEqual(errors, []);
    return { cold, warm };
  } catch (e) {
    console.error(
      "Browser errors",
      errors,
      site.requests.map((r) => r.path),
    );
    throw e;
  } finally {
    await page.close();
  }
}
