<script setup lang="ts">
import { ImageIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { SavedCreativeSummary } from '#shared/types/history'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'

definePageMeta({ layout: 'app' })
useSeoMeta({ title: 'History · VisionForge' })

const studio = useStudio()
const { data, pending, error, refresh } = useFetch<SavedCreativeSummary[]>('/api/creatives', { default: () => [], server: false })
const query = ref('')
const opening = ref<string | null>(null)

const items = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? data.value.filter(i => `${i.business} ${i.headline}`.toLowerCase().includes(q)) : data.value
})

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const sizeName = (key: string) => SOCIAL_SIZES.find(s => s.key === key)?.name ?? key

async function open(id: string) {
  opening.value = id
  try {
    await studio.openSaved(id)
    await navigateTo('/studio')
  }
  catch {
    toast.error('Could not open this creative')
  }
  finally {
    opening.value = null
  }
}

async function remove(item: SavedCreativeSummary) {
  if (!confirm(`Delete "${item.headline}" from history? This can't be undone.`)) return
  await $fetch(`/api/creatives/${item.id}`, { method: 'DELETE' })
  if (studio.savedId.value === item.id) studio.savedId.value = null
  await refresh()
  toast.success('Deleted from history')
}
</script>

<template>
  <section class="mx-auto max-w-[1400px] px-4 pb-16 pt-8 sm:px-6">
    <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="font-display text-[clamp(26px,3vw,36px)] font-bold leading-none">History</h1>
        <p class="mt-2 text-sm text-muted-foreground">Every creative you generate is saved here, with your edits. Open one to keep working on it.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Input v-model="query" placeholder="Search client or headline" class="h-9 w-64 rounded-full" />
        <Button as-child class="rounded-full">
          <NuxtLink to="/studio"><PlusIcon /> New creative</NuxtLink>
        </Button>
      </div>
    </header>

    <ClientOnly>
    <template #fallback><div class="grid place-items-center py-24 text-muted-foreground"><Spinner /></div></template>
    <div v-if="pending" class="grid place-items-center py-24 text-muted-foreground"><Spinner /></div>
    <p v-else-if="error" class="py-24 text-center text-sm text-destructive">Could not load history.</p>
    <div v-else-if="!items.length" class="grid place-items-center gap-3 rounded-[26px] border border-dashed py-24 text-center text-sm text-muted-foreground">
      <ImageIcon class="size-8" />
      <p v-if="query">Nothing matches "{{ query }}".</p>
      <p v-else>No creatives yet. Generate one in the studio and it shows up here.</p>
    </div>

    <ul v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <li v-for="item in items" :key="item.id" class="group flex flex-col overflow-hidden rounded-[22px] border bg-card">
        <button type="button" class="relative grid aspect-square place-items-center bg-[#0e0e10] p-3" :disabled="!!opening" @click="open(item.id)">
          <img :src="item.thumb" :alt="item.headline" class="max-h-full max-w-full rounded-md object-contain shadow-[0_8px_30px_rgba(0,0,0,.5)] transition group-hover:scale-[1.02]">
          <span v-if="opening === item.id" class="absolute inset-0 grid place-items-center bg-black/50"><Spinner /></span>
        </button>
        <div class="flex flex-1 flex-col gap-1 p-4">
          <p class="flex items-center gap-2 text-xs text-muted-foreground">
            <span class="truncate">{{ item.business || 'Untitled client' }}</span>
            <span v-if="studio.savedId.value === item.id" class="ml-auto flex-none rounded-full bg-brand px-2 py-px text-[11px] font-medium text-white">In studio</span>
          </p>
          <p class="line-clamp-2 font-medium leading-snug">{{ item.headline }}</p>
          <p class="mt-auto pt-2 text-xs text-muted-foreground">
            {{ dateFmt.format(new Date(item.createdAt)) }}
            · {{ item.sizes.length }} {{ item.sizes.length === 1 ? 'size' : 'sizes' }}
            <template v-if="item.costUsd !== null"> · {{ formatUsd(item.costUsd) }}</template>
          </p>
          <p class="text-xs text-muted-foreground">Preview: {{ sizeName(item.activeSize) }}<template v-if="item.updatedAt !== item.createdAt"> · edited</template></p>
          <div class="mt-3 flex gap-2">
            <Button size="sm" class="flex-1 rounded-full" :disabled="!!opening" @click="open(item.id)">Open</Button>
            <Button size="sm" variant="outline" class="rounded-full" aria-label="Delete" @click="remove(item)"><Trash2Icon /></Button>
          </div>
        </div>
      </li>
    </ul>
    </ClientOnly>
  </section>
</template>
