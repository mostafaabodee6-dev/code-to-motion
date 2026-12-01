// Skilo on Cloudflare Workers (skilo.site).
//
// The repo root is one static build that GitHub Pages serves under
// /code-to-motion/ (mostafaabodee6-dev.github.io/code-to-motion/). On
// skilo.site the same files are served at the domain root, so this Worker:
//   1. redirects old /code-to-motion/... links to the same path without it;
//   2. serves every file from the static assets (env.ASSETS);
//   3. removes the /code-to-motion prefix from links inside HTML, JS, CSS and
//      JSON/XML text, so pages, scripts and fonts load from the root.
// Links to github.com/mostafaabodee6-dev/code-to-motion and the GitHub Pages
// address are left untouched.

const PREFIX = '/code-to-motion';
const TEXT_TYPES = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/;
// "/code-to-motion/" that is a site path, not part of a GitHub URL.
const PATH_RE = /(?<![\w.\\-])\/code-to-motion(?=\/|["'`?#)\s&\\]|$)/g;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Old GitHub Pages style links on the new domain -> clean URL.
    if (url.pathname === PREFIX || url.pathname.startsWith(PREFIX + '/')) {
      url.pathname = url.pathname.slice(PREFIX.length) || '/';
      return Response.redirect(url.toString(), 301);
    }

    const res = await env.ASSETS.fetch(request);
    const type = res.headers.get('content-type') || '';
    if (request.method !== 'GET' || !TEXT_TYPES.test(type) || res.status === 304 || !res.body) {
      return res;
    }

    const text = await res.text();
    if (!text.includes(PREFIX)) return new Response(text, res);

    const headers = new Headers(res.headers);
    headers.delete('content-length');
    headers.delete('etag');
    return new Response(text.replace(PATH_RE, ''), { status: res.status, statusText: res.statusText, headers });
  },
};
