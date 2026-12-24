// The site's merch store switch. While false nothing can be ordered: /merch
// shows a "Coming soon" page, the merch nudges (top-bar button, Merch tab,
// home shelf, footer band, scroll note) stay but say "Coming soon" with no
// prices, and the merch FAQ and news are hidden. Set to true to open the
// store again; nothing was deleted. The delegate
// app's store does not read this flag.
export const MERCH_STORE_OPEN = false;

// Where the merch pre-order form sends orders: the delegate app's API,
// which stores them and e-mails the organisers (app-mobile/lib/merch.js).
// The site has no database of its own. Also allowed in the CSP
// (next.config.ts, connect-src).
export const DELEGATE_APP_URL = (process.env.DELEGATE_APP_URL || "https://app-mobile-murex.vercel.app").replace(/\/$/, "");
export const merchOrderEndpoint = `${DELEGATE_APP_URL}/api/merch/order`;
