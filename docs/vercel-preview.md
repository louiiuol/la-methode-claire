# Preview Vercel / API staging

Configure the Vercel project to execute npm run build (vercel.json provides a
repository default; verify dashboard overrides). Enable exposed system
environment variables; VERCEL_ENV selects the build target.

- Local: npm start uses localhost:3333/api, unchanged.
- Preview: add public build variable LMC_PREVIEW_API_URL **Preview only**, with
  the dedicated HTTPS API from the Tailscale VPS (for example
  https://vps.example.ts.net:8443/api). The browser must be connected to the VPN.
  Missing or invalid preview URL fails the build, never falls back to production.
- Production: unchanged https://lmc.louiiuol.dev/api. The preview variable cannot
  override this target.

No database or secret value is embedded. The API URL is public client-side
configuration, not credentials. The preview config is generated for the build
and deleted afterward; Angular production optimization and hash routing stay
enabled. Verify effective Vercel preview and browser network requests after the
actual private HTTPS endpoint is set; no production Vercel settings changed
automatically here. The CI builds a synthetic preview and production bundle
and checks that each contains the intended API, with no network request to it.

Production release coordination (Vercel promotion versus API digest) is
separate and not activated in this PR.
