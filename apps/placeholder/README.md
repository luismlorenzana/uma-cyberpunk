# The placeholder

What uma-cyberpunk.web.app serves until the new Uma Cyberpunk launches: one static page at every path, and a `sw.js` that
replaces the old game's service worker and removes itself. The page clears what the old game left on a device (its
service worker, caches, IndexedDB and local storage), and the hosting headers ask the browser to do the same.

Nothing here makes a network call or asks for a sign-in. It's deployed by `.github/workflows/deploy.yml` (hosting only),
and it goes when the new game's launch workflow replaces it.
