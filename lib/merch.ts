// Where the merch pre-order form sends orders: the delegate app's API,
// which stores them and e-mails the organisers (app-mobile/lib/merch.js).
// The site has no database of its own. Also allowed in the CSP
// (next.config.ts, connect-src).
export const DELEGATE_APP_URL = (process.env.DELEGATE_APP_URL || "https://app-mobile-murex.vercel.app").replace(/\/$/, "");
export const merchOrderEndpoint = `${DELEGATE_APP_URL}/api/merch/order`;
