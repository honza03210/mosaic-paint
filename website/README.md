# The website on Cloudflare

A copy of the website (both editors and the lessons) at https://mosaic-paint.guessfi.workers.dev, next to the one on GitHub Pages. It has only static files; the Discord Activity is a separate Worker in [`../discord`](../discord/README.md), whose Wrangler this uses.

To update it, build the app (`npm run build` in the main folder), then in `discord`:

    npm run deploy-website
