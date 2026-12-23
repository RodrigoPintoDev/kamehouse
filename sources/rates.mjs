// How much of each currency one euro buys, from the European Central Bank.
import { getJson } from './http.mjs';

export async function euroRates() {
  try {
    const { rates } = await getJson('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,CAD');
    return { EUR: 1, ...rates };
  } catch (err) {
    console.warn(`Exchange rates: failed, keeping the prices we have (${err.message})`);
    return {};
  }
}
