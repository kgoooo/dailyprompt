# Set up your free feed relay (about 5 minutes)

Most news sites and YouTube block web apps from reading their feeds directly.
The relay is a tiny free program on Cloudflare that fetches feeds for your app.
It only answers your own site, only passes feeds through (not other web pages),
and stays well inside Cloudflare's free plan (100,000 requests a day; one refresh uses about 36).

## 1. Create the Worker

1. Go to **dash.cloudflare.com** and sign up or log in (free plan is fine).
2. In the left menu choose **Compute (Workers)** → **Workers & Pages** → **Create** → **Create Worker**
   (or **Start with Hello World**).
3. Name it `daily-prompt-relay` and click **Deploy**.
4. Click **Edit code**. Delete everything in the editor.
5. Open `worker/relay.js` from this folder, copy all of it, and paste it into the editor.
6. Check the `ALLOWED_ORIGINS` list near the top. It should contain your GitHub Pages
   address with no path, e.g. `https://kgoooo.github.io`.
7. Click **Deploy**.

Your relay address appears at the top, something like
`https://daily-prompt-relay.<your-name>.workers.dev`.

## 2. Connect the app

1. Open The Daily Prompt on your phone.
2. Tap the ⚙︎ gear (top right) → **Relay address** → paste the relay address.
3. Tap **Test relay**. You should see “✓ Relay works.”
4. Tap **Save settings**, then **Refresh**.

## If something goes wrong

- **“Couldn't reach the relay”**: check the address has no typos and starts with `https://`.
- **“Relay answered with 403”**: your site address isn't in `ALLOWED_ORIGINS`.
  Add it (scheme + host only, e.g. `https://kgoooo.github.io`), then **Deploy** again.
- **A few sources show an error in Settings → Sources**: individual sites sometimes block
  or change their feeds. The rest of the paper still prints; you can untick that source.
