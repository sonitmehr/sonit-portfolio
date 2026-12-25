/**
 * Name of our own copy of a cover: "https://host/steam/apps/620/header.jpg" becomes
 * "steam-apps-620-header.jpg". Kept apart so scripts/gaming-covers.ts can use it too.
 */
export const coverFile = (url: string) =>
  new URL(url).pathname
    .slice(1)
    .replace(/[^\w.]+/g, '-')
    .toLowerCase();
