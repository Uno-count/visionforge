import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['shadcn-nuxt'],
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
    // Bundle these once at startup. If Vite finds them mid-session it re-bundles and
    // the open tab can end up with two copies of Vue ("currentRenderingInstance" errors).
    optimizeDeps: {
      include: ['@imgly/background-removal', '@lucide/vue', '@vueuse/core', 'class-variance-authority', 'clsx', 'reka-ui', 'tailwind-merge', 'vue-sonner'],
    },
  },
  shadcn: { prefix: '', componentDir: './app/components/ui' },
  runtimeConfig: {
    // Server-only. Set ANTHROPIC_API_KEY (or NUXT_ANTHROPIC_API_KEY) in .env
    anthropicApiKey: '',
    anthropicModel: 'claude-opus-5-5',
  },
  app: {
    head: {
      title: 'VisionForge',
      htmlAttrs: { lang: 'en', class: 'dark' },
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter+Tight:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,700&family=Fredoka:wght@600&family=Playfair+Display:wght@700&family=Anton&family=Bricolage+Grotesque:opsz,wght@12..96,800&family=DM+Serif+Display&family=Archivo+Black&family=Great+Vibes&display=swap' },
      ],
    },
  },
})
