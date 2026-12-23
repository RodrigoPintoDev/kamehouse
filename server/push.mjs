// Sends notifications to phones.
import { sendNotification } from 'web-push';

// Browsers only ever hand out addresses on these services.
const SERVICES = /^https:\/\/([\w-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;
export const isSubscription = (s) => SERVICES.test(s?.endpoint) && typeof s.keys?.p256dh === 'string' && typeof s.keys?.auth === 'string' && JSON.stringify(s).length < 2000;

const site = () => `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;

/** Sends to every device and returns the ones that still exist. */
export async function notify(devices, { title, text, link }) {
  const vapidDetails = { subject: site(), publicKey: process.env.PUSH_PUBLIC_KEY, privateKey: process.env.PUSH_PRIVATE_KEY };
  const results = await Promise.allSettled(devices.map((d) => sendNotification(d, JSON.stringify({ title, text, link }), { vapidDetails, TTL: 3 * 86400 })));
  return devices.filter((_, i) => ![404, 410].includes(results[i].reason?.statusCode));
}
