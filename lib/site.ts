/** The store's public address, used in links inside emails. STORE_URL can override it (for a test copy). */
export const siteUrl = () => (process.env.STORE_URL || "https://www.nimovababy.com").replace(/\/$/, "");
