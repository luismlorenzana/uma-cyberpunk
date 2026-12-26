# The placeholder

What uma-cyberpunk.web.app served until the new Uma Cyberpunk went live on 26 December 2026: one static page at every path, and a `sw.js` that
replaces the old game's service worker and removes itself. The page clears what the old game left on a device (its
service worker, caches, IndexedDB and local storage), and the hosting headers ask the browser to do the same.

Nothing here makes a network call or asks for a sign-in. The game is in its place now, and nothing deploys this or uses it.
