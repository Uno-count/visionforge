<template>
  <footer class="overflow-hidden">
    <div class="mx-auto max-w-[1240px] px-4 pt-12 sm:px-8">
      <div class="flex flex-wrap justify-between gap-4 text-sm text-muted-foreground">
        <span>Context-aware images and copy for social media.</span>
        <nav class="flex gap-6" aria-label="Footer">
          <a href="#how" class="hover:text-foreground">How it works</a>
          <a href="#formats" class="hover:text-foreground">Formats</a>
          <NuxtLink to="/studio" class="hover:text-foreground">Studio</NuxtLink>
        </nav>
      </div>
      <p class="mt-10 select-none whitespace-nowrap font-display text-[clamp(40px,11vw,138px)] font-bold leading-[.8] tracking-tight text-transparent [-webkit-text-stroke:1.5px_#3a3a3f]" aria-hidden="true">
        VISIONFORGE
      </p>
    </div>
  </footer>
</template>
