# ContextCraft AI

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
