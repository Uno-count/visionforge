# VisionForge

AI content studio that turns a client's context (business, brand, audience, creative brief and reference photos) into on-brand social media visuals and copy, sized for each network.

**Stack:** Nuxt 4 · Vue 3 · TypeScript · Tailwind CSS v4 · shadcn-vue (Reka UI) · Lucide icons (`@lucide/vue`) · Anthropic TypeScript SDK · Zod

## Run it

```bash
npm install
cp .env.example .env          # add your key: NUXT_ANTHROPIC_API_KEY=sk-ant-...
npm run dev                   # http://localhost:3000
```

For local development you can skip the key and sign in instead: `ant auth login` (the SDK picks the profile up automatically). Get a key at https://platform.claude.com if you prefer `.env`.

Other scripts: `npm run build`, `npm run preview`, `npx nuxi typecheck`.

## How it works

1. **Context form** (`app/components/studio/StudioContextForm.vue`): business, brand voice and colours, audience and goal, brief, CTA, language, things to avoid. Saved in `localStorage`.
2. **Reference photos** (`StudioPhotoUploader.vue`): drag and drop or pick up to 6. They're downscaled to 1024px in the browser and sent to Claude, which picks the best one for the visual.
3. **Sizes** (`StudioSizePicker.vue`, `shared/utils/sizes.ts`): Instagram post/portrait, Story/Reel, Facebook, X, LinkedIn, TikTok, YouTube thumbnail, Pinterest.
4. **Generation** (`server/api/generate.post.ts`): one Claude call (`claude-opus-5-5`) with structured output validated by Zod (`shared/types/creative.ts`). Returns headline, subline, CTA, description, a caption per platform, hashtags, alt text, an image prompt, a palette, a layout and the chosen photo. Server-side refusal fallback is on (`fallbacks: "default"`); remove those two lines in the route if you don't want it.
5. **Visual** (`app/utils/canvas.ts`): composed on a `<canvas>` at the exact pixel size for each format, in four layouts (overlay, split, frame, poster). Save as PNG.

## Cost per generation

Every generation is costed from the token counts in Claude's reply, and you see an estimate before you spend anything.

- **Estimate before spending:** `POST /api/estimate` counts the exact input tokens with Claude's free token-counting endpoint (photos included) and assumes output from the number of formats. After 3 successful runs the output guess is calibrated from your real history. The studio shows "Estimated cost ≈ $x" next to Generate, and warns if this run would take the month past 80% of the budget or over it. It never blocks.
- **Permanent, shared records:** every call (ok, refused, cut off or failed) is saved on the server under `.data/kv/usage/<YYYY-MM>/` with Nitro storage, so the history and monthly totals survive restarts and are the same in every browser. The budget is saved there too (`GET/PUT /api/budget`). Months are UTC. Each record has a `version` (currently 2) so the format can change later.
- **Detailed accounting:** each record keeps cost and tokens per model (a server-side fallback answer is shown separately), the prices used and where they came from, the estimate it was compared with, timings (prepare, Claude, total), stop reason, message id, photo and format counts. `GET /api/usage` returns the budget, recent records and month stats (failed/refused/cut-off counts, average cost, actual vs. estimate ratio).
- **Prices:** Anthropic's API does not publish prices, so `shared/utils/pricing.ts` holds a built-in table (USD per million tokens) and `PUT /api/prices` saves an override per model when prices change. `GET /api/prices` also asks the Models API for the configured model's name and lifecycle. A model with no known price is shown as "unknown" and totals are marked as a lower bound.

Files: `server/utils/usageStore.ts` (storage), `server/utils/estimate.ts`, `server/utils/claudeRequest.ts` (the request, shared by estimate and generate so they match), `app/composables/useSpend.ts`, `StudioEstimate.vue`, `StudioCostPanel.vue`.

To move records to a database later, only `usageStore.ts` changes.

## Hashtag check (free)

Under the hashtags, **Check usage** shows how many TikTok and Instagram posts use each tag and labels it: good reach (1K to 5M posts), crowded (over 5M), very small (under 1K) or unused. Results are cached for 24 hours in `.data/`.

The counts come from a small free Python service in `hashtag-service/` that uses the open-source [TikTok-Api](https://github.com/davidteather/TikTok-Api) and [Instaloader](https://github.com/instaloader/instaloader) libraries. They read the platforms' web endpoints unofficially, so TikTok or Instagram can block them at times; a failed lookup just shows "unknown". Setup is in `hashtag-service/README.md`; then set `NUXT_HASHTAG_SERVICE_URL=http://127.0.0.1:8787` in `.env`. To move to a paid provider later, add one in `server/utils/hashtagProvider.ts`.

## Trends and context-driven visuals

- **Learn from top posts (free):** in step 4, pick a few hashtags and VisionForge reads the top TikTok and Instagram posts for them through `hashtag-service` (`POST /api/trends`, cached 6 hours). A short digest of their hooks, hashtags and sounds goes into the prompt as trend signals.
- **Research trends on the web (paid):** Claude's web search tool (up to 3 searches) looks up what's trending for the audience and market before writing. Searches cost $10 per 1,000 plus the result tokens Claude reads; the estimate adds about 2 searches and 20K input tokens, and each record stores the real search count.
- **Visuals follow the brief:** Claude draws a background illustration (SVG) specific to the business, offer, season and culture, picks the headline typeface from the brand voice (modern, editorial, friendly, classic or condensed), and chooses palette, layout and a fallback pattern. The SVG is sanitized in the browser before it's drawn.
- **Variety:** a creative angle picker, and each run steers away from the last 8 headlines for the same client. "New copy" writes a new take; "Shuffle look" restyles for free.

## Project layout

```
app/
  components/site/      header, hero, how-it-works, footer
  components/studio/    form, uploader, size picker, preview, copy blocks
  components/ui/        shadcn-vue components (button, input, tabs, toggle-group, …)
  composables/useStudio.ts   studio state + generate()
  utils/canvas.ts       image composition
  utils/sample.ts       sample client shown on first load
server/
  api/generate.post.ts  Claude API route
  utils/prompt.ts       system + user prompt
  utils/imageProvider.ts  interface for a future text-to-image model
shared/                 types, Zod schemas and size presets used by both sides
```

## Next steps

- **AI-generated photography:** implement `ImageProvider` for an image model and call it with `creative.imagePrompt`. This needs that provider's API key and is billed separately.
- Saved brand kits per client, generation history, and auth.
