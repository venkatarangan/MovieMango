# Operations

| Item | Setting |
|---|---|
| Repo | github.com/venkatarangan/MovieMango (public) |
| Hosting | GitHub Pages, source **GitHub Actions** (`.github/workflows/deploy.yml`: test → build → deploy on push to `main`) |
| Domain | `watch.mangoidiots.com`, set in Pages settings; `public/CNAME` matches |
| DNS (Cloudflare, managed by the owner) | `CNAME watch → venkatarangan.github.io`, **DNS only** (grey cloud). A proxied record would block GitHub's certificate |
| HTTPS | Let's Encrypt certificate issued by GitHub (renews automatically); **Enforce HTTPS** is on, so http redirects to https |
| Actions variables | `GA_ID` (GA4, currently `G-NBWLMTZJ22`; empty = no analytics), `GOOGLE_CLIENT_ID` (Drive sign-in; empty = Drive step skipped) |

## Routine tasks
- **Deploy:** push to `main`. **Roll back:** `git revert` the bad commit and push, or re-run an earlier successful workflow.
- **GA4 setup:** in the data stream's enhanced measurement, turn off "Page changes based on browser history events"; the app sends its own id-stripped page views, so leaving it on double-counts and leaks real paths.
- **Change analytics or Google sign-in:** edit the Actions variable, then re-run the latest workflow (Actions → Test and deploy → Re-run).
- **Domain health:** `gh api repos/venkatarangan/MovieMango/pages --jq '{cname, https_enforced, cert: .https_certificate.state}'`.
- **Certificate stuck on "none":** remove the custom domain and add it back (Settings → Pages, or `gh api -X PUT …/pages --input - <<<'{"cname": null}'`, then set `cname` again). That worked within a minute on 2026-10-03.
- **Domain verification:** `mangoidiots.com` is verified under the GitHub profile → Settings → Pages (TXT record `_github-pages-challenge-venkatarangan` in Cloudflare, done by 2026-11-23), so nobody else can claim its subdomains.

## External accounts
- **Google Cloud project** (for the OAuth client): web client created 2026-10-07 and published; branding verified (Auth → Branding: "Your branding has been verified and is being shown to users", confirmed 2026-11-23). Setup steps are in `docs/testing-locally.md`; privacy URL `https://watch.mangoidiots.com/privacy.html`.
- **Drive API quota:** sync is batched (at most 3 calls per sync, backoff on rate limits), and calls cost the owner nothing; data counts against each user's Drive.
- **TMDB, Gemini and MDBList:** each user brings their own key (MDBList's is optional); the project holds none.
- **Privacy pages:** `src/pages/Privacy.tsx` (in the app) and `public/privacy.html` (the URL given to Google) must stay in step: any new host or analytics event goes into both, and the "Last updated" date in `privacy.html` changes.
