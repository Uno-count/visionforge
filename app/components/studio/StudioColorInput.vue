<script setup lang="ts">
/** A colour swatch (opens the picker) with a hex box you can type or paste into. */
const props = defineProps<{ label: string, size?: 'sm' | 'md' }>()
const model = defineModel<string>({ required: true })

/** Accepts "#e63b2e", "e63b2e" or "#e3e"; anything else reverts to the current colour. */
function setHex(el: HTMLInputElement, pasted?: string) {
  const raw = (pasted ?? el.value).trim().replace(/^#/, '')
  const full = /^[0-9a-f]{3}$/i.test(raw) ? raw.split('').map(ch => ch + ch).join('') : raw
  if (/^[0-9a-f]{6}$/i.test(full)) model.value = `#${full.toLowerCase()}`
  el.value = model.value
}
const swatch = computed(() => props.size === 'sm' ? 'size-9' : 'size-11')
</script>

<template>
  <div class="flex items-center gap-2">
    <input v-model="model" type="color" :aria-label="`${label} colour picker`" :class="swatch" class="shrink-0 cursor-pointer rounded-full border bg-transparent p-0.5 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0.5">
    <label class="flex flex-col text-[12px] text-muted-foreground">
      {{ label }}
      <input
        :value="model"
        class="w-[5.5rem] rounded-md border bg-transparent px-2 py-1 font-mono text-[13px] text-foreground uppercase outline-none focus-visible:border-ring"
        maxlength="7"
        spellcheck="false"
        placeholder="#000000"
        @change="setHex($event.target as HTMLInputElement)"
        @paste.prevent="setHex($event.target as HTMLInputElement, $event.clipboardData?.getData('text'))"
      >
    </label>
  </div>
</template>
