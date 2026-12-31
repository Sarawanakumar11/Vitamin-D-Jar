# Vitamin D's Jars

A small static page: pick a mood, tap the matching jar, read a note. Plain HTML/CSS/JS, hosted on GitHub Pages, no database.
## Run locally

Serve the folder (scripts and `localStorage` don't behave under `file://`):

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/.

## After you change something

`index.html` loads its CSS and JS with `?v=5` on the end. When you edit any file in `css/` or `js/`, bump that number in all nine places (for example `?v=6`) before you push, so browsers fetch the new files instead of using their cached copy. Notes-only edits to `js/messages.js` need it too.

## Edit the notes

All notes live in `js/messages.js`, one array per jar id. No greeting or sign-off: the page adds them. Openers and sign-offs are in `js/config.js`. If you change how many notes a jar has, its shuffle deck rebuilds itself.

## Telegram pings (optional)

The page never holds the bot token. It calls a small Cloudflare Worker (`worker/worker.js`), which holds the secrets and talks to Telegram. Until `WORKER_URL` is set in `js/config.js`, every ping is a silent no-op.

What gets sent: the jar label, the kind (opened / "Let Sara know" / hug back / keeps coming back) and the time. Nothing else. Automatic pings fire only if she said yes on the first-visit card (changeable with the 🔔), and only in two cases:

- she opens a jar in `AUTO_PING_JARS` (hug, miss, thinking, love), or
- she reaches the per-visit note limit on a hard-day jar in `ALERT_JARS` (sad, cry, angry, stressed, lonely, doubt, home, tired, nervous), once per jar per visit.

`AUTO_PING_JARS` and `ALERT_JARS` exist in both `js/config.js` and `worker/worker.js`. Keep them in sync, and redeploy the Worker (`npx wrangler deploy`) after changing the Worker's copy. If the wording of what pings cover changes, bump `PING_VER` in `js/app.js` so everyone is asked again.

## Jars, groups, effects and rain

- Jars and shelf groups are in `js/config.js` (`JARS`, `GROUPS`). A new jar needs an entry in both, an array of notes in `js/messages.js`, and (optionally) a mood effect in `js/fx.js`.
- The **Craving something** and **Jom, meet up** jars (Tell Sara) are small forms, set in `TELL` in `js/config.js`. Her words go to Telegram only when she taps Send. The Worker accepts up to 200 characters, so redeploy it after changing what these send.
- The rain sound is the 🌧️ button in the top corner. It's off by default, loads the audio only when turned on, and remembers her choice. The file is set by `RAIN_SRC` in `js/config.js`.
- The **Breathe with me** jar (Rest and focus) has three patterns, set in `BREATHE` in `js/config.js`. The voice clips go in `assets/voice/` (`in.mp3`, `hold.mp3`, `out.mp3`); without them the jar works silently. The rain is lowered while the voice speaks. Nothing from this jar is sent anywhere.

### 1. Create the bot

1. In Telegram, open **@BotFather**, send `/newbot`, and follow the prompts.
2. Copy the **bot token** it gives you.
3. Open a chat with your new bot and send it any message (a bot can't message you first).

### 2. Get your chat id

Open this in a browser, with your token in place of `<TOKEN>`:

```
https://api.telegram.org/bot<TOKEN>/getUpdates
```

Find `"chat":{"id":123456789,...}` in the result. That number is your **chat id**.

### 3. Deploy the Worker

You need a free Cloudflare account and Node.js.

```powershell
cd worker
npx wrangler login
npx wrangler secret put BOT_TOKEN
npx wrangler secret put CHAT_ID
npx wrangler deploy
```

Paste the token and chat id when prompted. Before deploying, open `worker/wrangler.toml` and check:

- `ALLOWED_ORIGIN` is your real GitHub Pages origin (for example `https://<username>.github.io`, no path).
- `TIMEZONE` is yours (it only affects the time in the message).

`wrangler deploy` prints the Worker URL, like `https://vitamin-d-jars-relay.<you>.workers.dev`.

### 4. Point the page at it

Put the URL in `js/config.js`:

```js
WORKER_URL: "https://vitamin-d-jars-relay.<you>.workers.dev",
```

Commit and push. Test by opening the hug jar and pressing "Send him a hug back 🤗": a message should arrive in Telegram.

### What the Worker checks

- Only requests whose `Origin` matches `ALLOWED_ORIGIN`.
- `POST` only, small body, `jar` must be a known id, `kind` must be `open`, `letknow` or `hug`. `open` is accepted only for the auto-ping jars, and `hug` only for the hug jar.
- At most 30 pings per hour per IP, counted in memory (it resets if Cloudflare recycles the Worker).

The `Origin` check stops other websites from using your relay in a browser, but anyone can fake that header from a script. The rate limit and the fixed message format keep the worst case small: a few junk pings to you. If that ever happens, rotate the token with BotFather and run `wrangler secret put BOT_TOKEN` again.

## Deploy to GitHub Pages

Repo **Settings → Pages → Deploy from a branch → `main` / root**. The site appears at `https://<username>.github.io/<repo>/`. The page is public to anyone with the link, so keep the notes to things you're happy for anyone to read.
