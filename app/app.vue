<script setup lang="ts">
import { Toaster } from '@/components/ui/sonner'
import 'vue-sonner/style.css'

useSeoMeta({
  title: 'VisionForge',
  description: 'Turn client context, brand and creative requirements into on-brand social media images and copy, sized for every network.',
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <Toaster position="bottom-center" theme="dark" />
</template>
