<script setup lang="ts">
import { Label } from '@/components/ui/label'

defineProps<{ label: string, for?: string }>()
</script>

<template>
  <div class="grid gap-1.5">
    <Label :for="$props.for" class="text-[13px] font-normal text-muted-foreground">{{ label }}</Label>
    <slot />
  </div>
</template>
