# Deploying Credence

The dashboard ships as a static export and can deploy to Vercel without
any backend. The underwriting service is a separate FastAPI app that
needs its own host (Fly.io, Render, Railway). The on-chain bits stay
local unless you want the public XRPL EVM testnet (covered in
`HANDOFF.md` § D).

If you just want a shareable URL, do step 1 + step 2 — the page
renders the pre-computed `underwriting_scenarios.json` and works fully
read-only without the FastAPI service running.

---

## 1. Push to GitHub

A. Create an empty repo on GitHub: <https://github.com/new>
   - Name suggestion: `credence`
   - Don't initialize with a README — there's already one here
   - Visibility: Public if this is a portfolio piece

B. Add the remote and push:

```bash
git remote add origin git@github.com:<your-username>/credence.git
git branch -M main
git push -u origin main
```

(If you prefer HTTPS over SSH: `https://github.com/<you>/credence.git`.)

---

## 2. Deploy the dashboard to Vercel

A. Two small changes to `dashboard/src/app/layout.tsx`:

   Add `metadataBase` so the Open Graph image URL is absolute when
   shared on Slack / Twitter / LinkedIn. Replace `<your-domain>` with
   the actual Vercel URL you'll be assigned (or your custom domain):

```ts
export const metadata: Metadata = {
  metadataBase: new URL("https://credence.vercel.app"),  // <— add this
  title: "Credence — privacy-preserving credit decisioning",
  // ... rest unchanged
};
```

   And give the live-form component a way to point at a hosted FastAPI
   instance — it already reads `NEXT_PUBLIC_UNDERWRITING_URL` if set
   (`dashboard/src/components/product/LiveApplicationForm.tsx`).

B. On Vercel:

   1. Go to <https://vercel.com/new>
   2. Import the GitHub repo
   3. **Root Directory:** `dashboard`
   4. **Framework Preset:** Next.js (auto-detected)
   5. **Environment Variables:** none required for the read-only
      scenario walkthrough. If you want the live form to hit a hosted
      backend, add `NEXT_PUBLIC_UNDERWRITING_URL=https://your-backend`.
   6. Click Deploy.

   First build takes ~2 minutes. After deploy, paste the production URL
   into <https://www.opengraph.xyz/> to verify the social card renders
   correctly across platforms.

---

## 3. (Optional) Deploy the underwriting service

The FastAPI service exposes the live form's backend. It needs Python
3.12, the requirements from `requirements.txt`, and access to
`fl/model_checkpoint.pt`.

### Quickest path: Fly.io

`fly.toml` (place at repo root):

```toml
app = "credence-underwriting"
primary_region = "iad"

[build]
  builder = "paketobuildpacks/builder:base"

[env]
  PORT = "8080"

[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = true
  auto_start_machines = true
  min_machines_running = 0
```

You'll need to commit `fl/model_checkpoint.pt` for the deploy to find
it, OR have the Dockerfile run `python -m fl.run_experiments` at build
(takes about 2 minutes and is honest). The .gitignore currently
excludes `*.pt`; if you commit the checkpoint, override with
`git add -f fl/model_checkpoint.pt`.

Then:

```bash
fly launch
fly secrets set CORS_ORIGIN=https://credence.vercel.app
fly deploy
```

Once it's up, set `NEXT_PUBLIC_UNDERWRITING_URL` in Vercel to the
Fly app URL and the live form will work in production.

### Quickest path: Render

Same shape — Web Service, Python environment, start command:

```bash
uvicorn underwriting.app:app --host 0.0.0.0 --port $PORT
```

Build command:

```bash
pip install -r requirements.txt && python -m data.generate_banks && python -m fl.run_experiments
```

(Slow on cold start, but produces a fresh checkpoint deterministically.)

---

## 4. Verify after deploy

- Open the Vercel URL. Both `/` and `/research` should render. Browser
  tab favicon should be the italic-`c` mark.
- Paste the URL into <https://www.opengraph.xyz/>. The OG card should
  show the journal-cover image; if you see a placeholder, you forgot
  step 2A `metadataBase`.
- If you deployed the FastAPI service: the live form on `/` should
  show "service online" with a green dot when `NEXT_PUBLIC_UNDERWRITING_URL`
  points at the live backend.
