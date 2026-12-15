<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ step: number, title: string, icon: Component, id?: string }>()
</script>

<template>
  <fieldset :id="id" class="space-y-4 border-t py-6">
    <legend class="contents">
      <span class="flex items-center gap-2.5 font-display text-[15px] font-medium">
        <span class="text-brand">{{ step }}</span>
        <component :is="icon" class="size-4 text-muted-foreground" />
        {{ title }}
      </span>
    </legend>
    <slot />
  </fieldset>
</template>
