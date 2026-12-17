# Hashtag service (free)

A small Python service that tells VisionForge how often a hashtag is used:

- **TikTok:** video count and view count, via [TikTok-Api](https://github.com/davidteather/TikTok-Api) (MIT).
- **Instagram:** post count, via [Instaloader](https://github.com/instaloader/instaloader) (MIT).

Both are free and open source, but unofficial: they read the platforms' own web endpoints, which
TikTok and Instagram's terms don't allow and can block at any time. VisionForge caches every
result for 24 hours and shows "unknown" when a lookup fails, so the studio keeps working.

## Setup (once)

```bash
cd hashtag-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m playwright install chromium   # TikTok-Api drives a hidden browser
```

Instagram only answers logged-in sessions. Use a **spare** Instagram account, not a client's
or your main one, because heavy use can get it limited:

```bash
instaloader --login=YOUR_SPARE_USERNAME   # asks for the password once, saves a session file
```

## Run

```bash
cd hashtag-service
source .venv/bin/activate
IG_USERNAME=YOUR_SPARE_USERNAME uvicorn main:app --port 8787
```

And in VisionForge's `.env`:

```
NUXT_HASHTAG_SERVICE_URL=http://127.0.0.1:8787
```

Without `IG_USERNAME` only TikTok is checked. Without the service running, the studio simply
doesn't show counts.

## Optional settings

| Variable | What it does |
|---|---|
| `TIKTOK_MS_TOKEN` | The `msToken` cookie from tiktok.com in your browser. Makes TikTok blocks less likely. |
| `TIKTOK_HEADLESS=false` | Shows the browser window. TikTok blocks headless browsers more often. |
| `TIKTOK_BROWSER` | `chromium` (default), `firefox` or `webkit`. |
| `TIKTOK_EXECUTABLE_PATH` | Use an installed browser instead of Playwright's, e.g. `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. |
| `IG_DELAY_SECONDS` | Pause between Instagram lookups (default 2). |
| `IG_SESSION_FILE` | Custom path of the Instaloader session file. |

## API

- `GET /health`
- `POST /lookup` with `{"tags": ["coffee", "#nochebuena"], "platforms": ["tiktok", "instagram"]}`
  returns `{"results": [{"tag", "platform", "posts", "views", "error"}]}`.
- `POST /trends` with `{"seeds": ["nochebuena", "bilao"]}` returns the top TikTok videos and Instagram posts
  under each hashtag (caption, hashtags, views or likes, TikTok sound, link). VisionForge turns these into
  "trend signals" for the prompt and caches them for 6 hours.
