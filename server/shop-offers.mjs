// The shop offers from the last daily update, by Pop id.
const LIST = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/data/offers.json`;

export const shopOffers = () => fetch(LIST, { signal: AbortSignal.timeout(5000) }).then((res) => (res.ok ? res.json() : {})).catch(() => ({}));
