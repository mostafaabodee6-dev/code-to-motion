// Skilo on Cloudflare Workers (skilo.site).
// The site is built for the domain root. This Worker only:
//   1. redirects old GitHub Pages style links (/code-to-motion/...) to the same path without the prefix;
//   2. serves the static files, with long caching for fingerprinted build assets.

const PREFIX = '/code-to-motion';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === PREFIX || url.pathname.startsWith(PREFIX + '/')) {
      url.pathname = url.pathname.slice(PREFIX.length) || '/';
      return Response.redirect(url.toString(), 301);
    }
    const res = await env.ASSETS.fetch(request);
    if (res.ok && url.pathname.startsWith('/_astro/')) {
      const r = new Response(res.body, res);
      r.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return r;
    }
    return res;
  },
};
