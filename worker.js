/**
 * Cloudflare Worker entrypoint for FinSureUI.
 *
 * - Proxies `/api/v1/*`, `/v1/*`, and `/health` to `env.FINOS_API_URL` so the
 *   UI and FinOS backend share a single origin (no CORS, first-party cookies,
 *   no personal URL committed to Git).
 * - Serves all static SPA assets via the `ASSETS` binding.
 *
 * Configure the backend URL as a Worker secret/variable:
 *   npx wrangler secret put FINOS_API_URL
 *   # e.g. https://your-finos-backend.example.com
 */

function rewriteSetCookie(cookie, isHttps) {
  let out = cookie.replace(/;\s*Domain=[^;]+/gi, "");
  if (!isHttps) {
    out = out.replace(/;\s*Secure/gi, "");
  }
  if (/^finos_session=/i.test(out)) {
    if (!/;\s*SameSite=/i.test(out)) out += "; SameSite=Lax";
    if (!/;\s*HttpOnly/i.test(out)) out += "; HttpOnly";
  }
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isApi =
      url.pathname === "/api/v1" ||
      url.pathname.startsWith("/api/v1/") ||
      url.pathname === "/v1" ||
      url.pathname.startsWith("/v1/") ||
      url.pathname === "/health";

    if (!isApi) {
      return env.ASSETS.fetch(request);
    }

    const base = (env.FINOS_API_URL || "").trim().replace(/\/+$/, "");
    if (!base) {
      return new Response(
        JSON.stringify({
          detail:
            "FINOS_API_URL is not configured on this Cloudflare Worker. Run: npx wrangler secret put FINOS_API_URL",
        }),
        {
          status: 503,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        }
      );
    }

    const upstreamPath =
      url.pathname === "/health"
        ? "/health"
        : url.pathname.replace(/^\/api\/v1(?=\/|$)/, "/v1");
    const targetUrl = `${base}${upstreamPath}${url.search}`;

    const headers = new Headers(request.headers);
    let targetOrigin;
    try {
      targetOrigin = new URL(base);
    } catch {
      return new Response(
        JSON.stringify({
          detail: "FINOS_API_URL is not a valid URL. Update it with: npx wrangler secret put FINOS_API_URL",
        }),
        {
          status: 503,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        }
      );
    }
    const clientIp = request.headers.get("cf-connecting-ip");
    headers.set("host", targetOrigin.host);
    headers.set("x-forwarded-host", url.host);
    headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
    if (clientIp) {
      const existing = headers.get("x-forwarded-for");
      headers.set("x-forwarded-for", existing ? `${existing}, ${clientIp}` : clientIp);
    }
    headers.delete("cf-connecting-ip");

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      // Buffer request body so multipart/form-data PDF uploads never fail
      // due to streaming body / Content-Length issues in Workers fetch().
      const bodyBuf = await request.arrayBuffer();
      init.body = bodyBuf;
      headers.set("content-length", String(bodyBuf.byteLength));
    }

    let upstream;
    try {
      upstream = await fetch(targetUrl, init);
    } catch (err) {
      console.error("FinOS backend fetch failed:", err?.message || err);
      return new Response(
        JSON.stringify({ detail: "FinOS API unavailable" }),
        {
          status: 502,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        }
      );
    }

    const outHeaders = new Headers(upstream.headers);
    outHeaders.set("Cache-Control", "no-store");
    outHeaders.set("X-Content-Type-Options", "nosniff");
    outHeaders.set("X-Frame-Options", "DENY");
    outHeaders.set("Referrer-Policy", "strict-origin-when-cross-origin");
    outHeaders.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");

    const isHttps = url.protocol === "https:";
    const setCookies =
      typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : [];
    if (setCookies.length > 0) {
      outHeaders.delete("set-cookie");
      for (const cookie of setCookies) {
        outHeaders.append("Set-Cookie", rewriteSetCookie(cookie, isHttps));
      }
    }

    const nullBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
    return new Response(nullBody ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: outHeaders,
    });
  },
};
