<script setup lang="ts">
import { CheckIcon, CopyIcon } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'

const props = defineProps<{ title: string, text: string, extra?: { label: string, text: string } }>()
const { copy, copied } = useClipboard({ legacy: true })

async function doCopy(text: string) {
  try {
    await copy(text)
    toast.success(`${props.title} copied`)
  }
  catch {
    toast.error('Copy was blocked by the browser')
  }
}
</script>

<template>
  <div class="border-t pt-3">
    <header class="mb-1 flex items-center justify-between gap-2.5">
      <h3 class="text-[13px] font-semibold text-muted-foreground">{{ title }}</h3>
      <div class="flex gap-1.5">
        <Button v-if="extra" variant="outline" size="xs" class="rounded-full" @click="doCopy(extra.text)">{{ extra.label }}</Button>
        <Button variant="outline" size="xs" class="rounded-full" @click="doCopy(text)">
          <CheckIcon v-if="copied" /><CopyIcon v-else /> Copy
        </Button>
      </div>
    </header>
    <slot><p class="whitespace-pre-wrap text-[15px]">{{ text }}</p></slot>
  </div>
</template>
