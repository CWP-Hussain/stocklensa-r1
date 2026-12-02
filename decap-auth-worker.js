/**
 * StockLensa — Decap CMS GitHub OAuth proxy (Cloudflare Worker)
 *
 * Why this file exists:
 * Decap CMS logs in with GitHub, but GitHub OAuth needs a client SECRET,
 * and a secret must never live in the browser or in config.yml. This tiny
 * Worker keeps the secret on the server side and only hands the browser
 * a short-lived access token.
 *
 * Standard Decap/GitHub OAuth-proxy pattern (same as the well-known
 * netlify-cms-github-oauth-provider): two routes, /auth and /callback.
 *
 * DEPLOY (one time, about 5 minutes):
 *   1. npm install -g wrangler   (or: npx wrangler)
 *   2. wrangler login
 *   3. wrangler deploy decap-auth-worker.js --name stocklensa-decap-auth
 *      (or create the Worker in the Cloudflare dashboard and paste this code)
 *   4. Set the secrets — NEVER hard-code them here:
 *        wrangler secret put GITHUB_OAUTH_CLIENT_ID
 *        wrangler secret put GITHUB_OAUTH_CLIENT_SECRET
 *      (Use the Client ID / Client Secret from the GitHub OAuth App you
 *      created for https://stocklensa.com — see BLOG_SETUP_GUIDE_ROMAN_URDU.md)
 *   5. Copy the Worker URL, e.g.
 *        https://stocklensa-decap-auth.<your-subdomain>.workers.dev
 *      and paste it as `auth_endpoint` in admin/config.yml
 *      (…/auth at the end) and as the Authorization callback URL in the
 *      GitHub OAuth App: <worker-url>/callback
 *
 * No key, secret or token is stored in this file.
 */

const ALLOWED_ORIGINS = ['https://stocklensa.com', 'https://stocklensa.pages.dev'];
const DEFAULT_ORIGIN = 'https://stocklensa.com';

// The admin runs on BOTH domains until the custom domain is connected:
// stocklensa.com/admin (live goal) and stocklensa.pages.dev/admin (live now).
// The login popup must post the token back to the SAME origin the admin
// page runs on, so we read it from the Referer and validate it against
// this allowlist — never echo an arbitrary Origin.
function originFor(request) {
  const ref = request.headers.get('Referer') || '';
  try {
    const o = new URL(ref).origin;
    if (ALLOWED_ORIGINS.includes(o)) return o;
  } catch (_) {}
  return DEFAULT_ORIGIN;
}

function jsonResponse(obj, status = 200, origin = DEFAULT_ORIGIN) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,  // SECURITY: allowlist only, never echo the request Origin
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

function getCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  const hit = raw.split(';').map((c) => c.trim()).find((c) => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : '';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': originFor(request),
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    // Step 1 — Decap CMS opens this URL. We send the user to GitHub.
    if (url.pathname === '/auth') {
      const origin = originFor(request);
      const state = crypto.randomUUID();
      const params = new URLSearchParams({
        client_id: env.GITHUB_OAUTH_CLIENT_ID,
        redirect_uri: `${url.origin}/callback`,
        scope: 'repo,user',
        state,
      });
      // SECURITY: the random `state` is stored in a short-lived HttpOnly
      // cookie and verified in /callback — without this, anyone could
      // complete an OAuth login in the owner's browser (login CSRF).
      // The admin origin rides in the same cookie so /callback posts the
      // token back to exactly the page that started the login.
      return new Response(null, {
        status: 302,
        headers: {
          Location: `https://github.com/login/oauth/authorize?${params.toString()}`,
          'Set-Cookie': `decap_oauth_state=${state}|${encodeURIComponent(origin)}; HttpOnly; Secure; SameSite=Lax; Path=/callback; Max-Age=600`,
        },
      });
    }

    // Step 2 — GitHub sends the user back with a code. We exchange the
    // code for a token on the server (the secret never leaves the Worker)
    // and post the token back to the Decap CMS window.
    if (url.pathname === '/callback') {
      // SECURITY: verify the state we set in /auth — rejects logins
      // the owner did not start (login CSRF protection).
      const state = url.searchParams.get('state');
      const saved = getCookie(request, 'decap_oauth_state');
      const [savedState, savedOrigin] = (saved || '').split('|');
      const origin = ALLOWED_ORIGINS.includes(savedOrigin) ? savedOrigin : DEFAULT_ORIGIN;
      if (!state || !savedState || state !== savedState) {
        return new Response('Invalid OAuth state. Please start the login again from the admin page.', { status: 403 });
      }
      const code = url.searchParams.get('code');
      if (!code) {
        return new Response('Missing code from GitHub.', { status: 400 });
      }
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: env.GITHUB_OAUTH_CLIENT_ID,
          client_secret: env.GITHUB_OAUTH_CLIENT_SECRET,
          code,
        }),
      });
      const data = await tokenRes.json();
      if (!data.access_token) {
        return new Response('GitHub did not return a token. Check the OAuth App client ID/secret.', { status: 500 });
      }
      // Decap handshake (decap-cms 3.8.0 authenticator, verified in its bundle):
      // the callback page must FIRST post 'authorizing:github' to the admin
      // window; Decap echoes it back, and ONLY then accepts the
      // 'authorization:github:success:…' message. Posting the success message
      // without the handshake is silently ignored, so login never completes.
      const html = `<!DOCTYPE html><html><body><script>
        (function () {
          var token = ${JSON.stringify(data.access_token)};
          var msg = 'authorization:github:success:' + JSON.stringify({ token: token, provider: 'github' });
          var adminOrigin = ${JSON.stringify(origin)};
          function onHandshake(e) {
            if (e.data === 'authorizing:github') {
              window.removeEventListener('message', onHandshake);
              if (window.opener) { window.opener.postMessage(msg, adminOrigin); }
              setTimeout(function () { window.close(); }, 200);
            }
          }
          window.addEventListener('message', onHandshake);
          if (window.opener) { window.opener.postMessage('authorizing:github', adminOrigin); }
          setTimeout(function () {
            document.getElementById('status').textContent = 'Login did not complete — please close this window and try again from the admin page.';
          }, 30000);
        })();
      </script><p id="status">Login successful. You can close this window.</p></body></html>`;
      return new Response(html, { headers: { 'Content-Type': 'text/html' } });
    }

    return jsonResponse({ ok: true, service: 'stocklensa-decap-auth' }, 200);
  },
};
