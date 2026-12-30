/**
 * Tells the page whether printok.store currently lets this site show it in a
 * frame. PrintOK refuses every other site by default, which is right for
 * something that takes payments, and a browser can't read another site's
 * headers to find out. Fixed address on purpose: this fetches nothing else.
 */
const PRINTOK = 'https://printok.store/'

export function allowsFrame(headers, origin) {
  const ancestors = /frame-ancestors([^;]*)/i.exec(headers.get('content-security-policy') ?? '')
  // When frame-ancestors is present, browsers ignore X-Frame-Options.
  if (ancestors) return ancestors[1].trim().split(/\s+/).some((s) => s === origin || s === '*')
  return !headers.get('x-frame-options')
}

export async function GET(request) {
  let ok = false
  try {
    const res = await fetch(PRINTOK, { method: 'HEAD', signal: AbortSignal.timeout(4000) })
    ok = res.ok && allowsFrame(res.headers, new URL(request.url).origin)
  } catch {
    // Unreachable: the page falls back to its picture of the site.
  }
  return Response.json({ ok }, { headers: { 'cache-control': 's-maxage=300' } })
}
