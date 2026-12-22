const HEADERS = { 'user-agent': 'pop-shelf-catalog/1.0' };
const TIMEOUT_MS = 20_000;
const RETRY_AFTER_MS = 3000;

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, retries = 1) {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res;
  } catch (err) {
    if (!retries) throw err;
    await pause(RETRY_AFTER_MS);
    return get(url, retries - 1);
  }
}
export const getText = async (url) => (await get(url)).text();
export const getJson = async (url) => (await get(url)).json();
