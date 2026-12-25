const HEADERS = { 'user-agent': 'pop-catalog/1.0' };
const TIMEOUT_MS = 20_000;
const RETRY_AFTER_MS = 3000, LONGEST_WAIT_MS = 120_000;

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, retries = 1) {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${url}`), { status: res.status, waitMs: Number(res.headers.get('retry-after')) * 1000 || 0 });
    return res;
  } catch (err) {
    // A shop that says how long to wait gets that long.
    if (!retries || err.status === 404 || err.waitMs > LONGEST_WAIT_MS) throw err;
    await pause(Math.max(RETRY_AFTER_MS, (err.waitMs ?? 0) + 1000));
    return get(url, retries - 1);
  }
}
export const getText = async (url) => (await get(url)).text();
export const getJson = async (url) => (await get(url)).json();
