// Serves the Markdown version of a page (its index.md, written by prerender.mjs) to clients whose
// Accept header prefers text/markdown, such as AI agents, and the HTML to everyone else. wrangler.jsonc
// runs this Worker only for the pages; every other file is served straight from the static assets.

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };

// The q value the Accept header gives a media type, or 0 when it doesn't list it.
function quality(accept: string, type: string) {
  for (const range of accept.split(',')) {
    const [name, ...params] = range.split(';').map(s => s.trim().toLowerCase());
    if (name !== type) continue;
    const q = params.find(p => p.startsWith('q='));
    return q ? Number(q.slice(2)) || 0 : 1;
  }
  return 0;
}

export default {
  async fetch(request: Request, env: Env) {
    const accept = request.headers.get('Accept') ?? '';
    const markdown = quality(accept, 'text/markdown');
    const url = new URL(request.url);
    const md = url.pathname.endsWith('/') ? `${url.pathname}index.md` : null;
    if (md && markdown > 0 && markdown >= quality(accept, 'text/html')) {
      const response = await env.ASSETS.fetch(new Request(new URL(md, url), request));
      if (response.ok) {
        const out = new Response(response.body, response);
        out.headers.set('Content-Type', 'text/markdown; charset=utf-8');
        out.headers.append('Vary', 'Accept');
        return out;
      }
    }
    const response = await env.ASSETS.fetch(request);
    if (!md) return response;
    const out = new Response(response.body, response);
    out.headers.append('Vary', 'Accept');
    out.headers.append('Link', `<${md}>; rel="alternate"; type="text/markdown"`);
    return out;
  },
};
