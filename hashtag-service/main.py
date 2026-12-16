"""
VisionForge hashtag service: free, open-source lookups of how often a hashtag is used.

- TikTok: TikTokApi (https://github.com/davidteather/TikTok-Api) -> video count and view count.
- Instagram: Instaloader (https://github.com/instaloader/instaloader) -> post count.
  Instagram only answers logged-in sessions: run `instaloader --login=<spare account>` once,
  then set IG_USERNAME. Your password never goes in a file here.

Both libraries read TikTok and Instagram's own web endpoints. They are free but unofficial:
the platforms can rate-limit or block them at any time, so the Nuxt app caches results for
24 hours and treats every failure as "unknown" instead of an error.

Run:  uvicorn main:app --port 8787
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import time
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel, Field

log = logging.getLogger("hashtags")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

Platform = Literal["tiktok", "instagram"]

TIKTOK_MS_TOKEN = os.getenv("TIKTOK_MS_TOKEN") or None
TIKTOK_HEADLESS = os.getenv("TIKTOK_HEADLESS", "true").lower() != "false"
TIKTOK_BROWSER = os.getenv("TIKTOK_BROWSER", "chromium")
# Use an installed browser instead of Playwright's download, e.g. Chrome's binary path.
TIKTOK_EXECUTABLE_PATH = os.getenv("TIKTOK_EXECUTABLE_PATH") or None
IG_USERNAME = os.getenv("IG_USERNAME") or None
IG_SESSION_FILE = os.getenv("IG_SESSION_FILE") or None
# Pause between Instagram lookups so a spare account isn't flagged for bursts.
IG_DELAY_SECONDS = float(os.getenv("IG_DELAY_SECONDS", "2"))


class LookupRequest(BaseModel):
    tags: list[str] = Field(min_length=1, max_length=20)
    platforms: list[Platform] = Field(default_factory=lambda: ["tiktok", "instagram"])


class Stat(BaseModel):
    tag: str
    platform: Platform
    posts: int | None = None
    views: int | None = None
    error: str | None = None


def clean(tag: str) -> str:
    return re.sub(r"[^\w]", "", tag.lstrip("#"), flags=re.UNICODE).lower()


# ---------- TikTok ----------

class TikTok:
    def __init__(self) -> None:
        self.api = None
        self.lock = asyncio.Lock()
        self.error: str | None = None

    async def ensure(self):
        if self.api is not None:
            return self.api
        async with self.lock:
            if self.api is not None:
                return self.api
            from TikTokApi import TikTokApi  # imported lazily: it starts a browser

            api = TikTokApi()
            await api.__aenter__()
            await api.create_sessions(
                num_sessions=1,
                headless=TIKTOK_HEADLESS,
                ms_tokens=[TIKTOK_MS_TOKEN] if TIKTOK_MS_TOKEN else None,
                browser=TIKTOK_BROWSER,
                executable_path=TIKTOK_EXECUTABLE_PATH,
                sleep_after=3,
            )
            self.api = api
            return api

    async def reset(self) -> None:
        api, self.api = self.api, None
        if api is not None:
            try:
                await api.__aexit__(None, None, None)
            except Exception:  # noqa: BLE001
                pass

    async def lookup(self, tag: str) -> Stat:
        try:
            api = await self.ensure()
            data = await api.hashtag(name=tag).info()
            info = data.get("challengeInfo") or {}
            stats = info.get("statsV2") or info.get("stats") or {}
            if not info.get("challenge"):
                # TikTok answers unknown tags with an empty challenge: nobody has used it.
                return Stat(tag=tag, platform="tiktok", posts=0, views=0)
            return Stat(
                tag=tag,
                platform="tiktok",
                posts=_int(stats.get("videoCount")),
                views=_int(stats.get("viewCount")),
            )
        except Exception as err:  # noqa: BLE001
            log.warning("tiktok #%s failed: %s", tag, err)
            await self.reset()  # a fresh browser session next time usually recovers
            return Stat(tag=tag, platform="tiktok", error=_short(err))

    async def close(self) -> None:
        await self.reset()


# ---------- Instagram ----------

class Instagram:
    def __init__(self) -> None:
        self.loader = None
        self.last = 0.0
        self.lock = asyncio.Lock()

    def ensure(self):
        if self.loader is not None:
            return self.loader
        if not IG_USERNAME:
            raise RuntimeError("Instagram needs a login: run `instaloader --login=<username>` and set IG_USERNAME")
        import instaloader

        loader = instaloader.Instaloader(quiet=True, download_pictures=False, download_videos=False, save_metadata=False)
        loader.load_session_from_file(IG_USERNAME, IG_SESSION_FILE)
        self.loader = loader
        return loader

    def _lookup(self, tag: str) -> Stat:
        import instaloader

        loader = self.ensure()
        try:
            h = instaloader.Hashtag.from_name(loader.context, tag)
            return Stat(tag=tag, platform="instagram", posts=_int(h.mediacount))
        except instaloader.exceptions.QueryReturnedNotFoundException:
            return Stat(tag=tag, platform="instagram", posts=0)

    async def lookup(self, tag: str) -> Stat:
        async with self.lock:  # one at a time, spaced out
            wait = self.last + IG_DELAY_SECONDS - time.monotonic()
            if wait > 0:
                await asyncio.sleep(wait)
            try:
                return await asyncio.to_thread(self._lookup, tag)
            except Exception as err:  # noqa: BLE001
                log.warning("instagram #%s failed: %s", tag, err)
                return Stat(tag=tag, platform="instagram", error=_short(err))
            finally:
                self.last = time.monotonic()


def _int(v) -> int | None:
    try:
        return int(v) if v is not None else None
    except (TypeError, ValueError):
        return None


def _short(err: Exception) -> str:
    text = str(err).strip().splitlines()[0] if str(err).strip() else type(err).__name__
    return text[:200]


tiktok = TikTok()
instagram = Instagram()


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await tiktok.close()


app = FastAPI(title="VisionForge hashtag service", lifespan=lifespan)


@app.get("/health")
async def health():
    return {
        "ok": True,
        "tiktok": True,
        "instagram": bool(IG_USERNAME),
        "instagramHint": None if IG_USERNAME else "Set IG_USERNAME after `instaloader --login=<username>`",
    }


@app.post("/lookup")
async def lookup(req: LookupRequest) -> dict:
    tags = list(dict.fromkeys(t for t in (clean(t) for t in req.tags) if t))
    results: list[Stat] = []
    if "tiktok" in req.platforms:
        # Sequential: one browser session, and TikTok is quicker to block parallel bursts.
        for t in tags:
            results.append(await tiktok.lookup(t))
    if "instagram" in req.platforms:
        if not IG_USERNAME:
            results += [Stat(tag=t, platform="instagram", error="Instagram not set up (IG_USERNAME)") for t in tags]
        else:
            for t in tags:
                results.append(await instagram.lookup(t))
    return {"results": [r.model_dump() for r in results]}
