import { Server } from 'node:net';
import type { Browser, Page } from 'puppeteer';

/** Module-level Chromium handle and reusable page pool shared across renderBatch calls. */

const MAX_PAGES = 16;

let browser: Browser | null = null;
let launching: Promise<Browser> | null = null;
const freePages: Page[] = [];
let livePages = 0;
const waiters: Array<() => void> = [];

function clearState(wake: boolean): void {
  browser = null;
  launching = null;
  freePages.length = 0;
  livePages = 0;
  if (wake) {
    for (const wakeOne of waiters.splice(0)) wakeOne();
  }
}

export function getBrowser(): Promise<Browser> {
  if (browser?.connected) return Promise.resolve(browser);
  if (launching) return launching;
  launching = (async () => {
    const puppeteer = (await import('puppeteer')).default;
    const b = await puppeteer.launch({ headless: true });
    // Do not let the Chromium child process keep a CLI invocation alive.
    b.process()?.unref();
    b.on('disconnected', () => {
      if (browser === b) clearState(true);
    });
    browser = b;
    return b;
  })().then(
    (b) => b,
    (err: unknown) => { launching = null; throw err; },
  );
  return launching;
}

export async function acquirePage(): Promise<Page> {
  for (;;) {
    const b = await getBrowser();
    const page = freePages.pop();
    if (page && !page.isClosed()) return page;
    if (livePages < MAX_PAGES) {
      livePages += 1;
      try { return await b.newPage(); }
      catch (err) { livePages -= 1; throw err; }
    }
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
}

export function releasePage(page: Page): void {
  if (browser?.connected && !page.isClosed()) freePages.push(page);
  else livePages = Math.max(0, livePages - 1);
  waiters.shift()?.();
}

export async function discardPage(page: Page): Promise<void> {
  livePages = Math.max(0, livePages - 1);
  try { await page.close(); } catch { /* already gone */ }
  waiters.shift()?.();
}

export async function withPages<T>(count: number, fn: (pages: Page[]) => Promise<T>): Promise<T> {
  const pages: Page[] = [];
  try {
    for (let i = 0; i < count; i += 1) pages.push(await acquirePage());
    return await fn(pages);
  } finally {
    for (const page of pages) releasePage(page);
  }
}

export async function closeBrowser(): Promise<void> {
  const b = browser;
  const free = freePages.splice(0);
  const pending = waiters.splice(0);
  clearState(false);
  for (const wakeOne of pending) wakeOne();
  for (const page of free) {
    try { await page.close(); } catch { /* already gone */ }
  }
  if (b) {
    try { await b.close(); } catch { /* already gone */ }
  }
}

export const disposeBrowser = closeBrowser;

/** Release the browser at the end of a CLI invocation; long-lived servers keep it warm. */
export async function closeBrowserIfNoServer(): Promise<void> {
  const handles = (process as unknown as { _getActiveHandles(): unknown[] })._getActiveHandles();
  const hasServer = handles.some((handle) => handle instanceof Server);
  if (!hasServer) await closeBrowser();
}

function killChild(): void {
  const child = browser?.process();
  if (child && child.exitCode === null && child.signalCode === null) {
    try { child.kill(); } catch { /* already gone */ }
  }
}

// Synchronous cleanup at process exit; unref above keeps CLI invocations from hanging.
process.once('exit', killChild);
for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  const onSignal = (): void => {
    killChild();
    process.removeListener(sig, onSignal);
    process.kill(process.pid, sig);
  };
  process.on(sig, onSignal);
}
