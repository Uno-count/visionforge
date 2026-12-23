<script setup lang="ts">
import type { Composition } from '#shared/types/creative'
import type { Hit } from '~/utils/canvas'
import type { FracRect } from '~/utils/editLayout'

/**
 * Hand editing over the rendered poster: select an element, drag it, resize it from the corner,
 * remove a decoration with Delete, undo with Cmd/Ctrl+Z. Edits change the current shape's composition only.
 */
const props = defineProps<{ hits: Hit[], width: number, height: number }>()
const comp = defineModel<Composition>({ required: true })
const selected = defineModel<string | null>('selected', { default: null })

const frac = (h: Hit): FracRect => ({ x: h.r.x / props.width, y: h.r.y / props.height, w: h.r.w / props.width, h: h.r.h / props.height })
const box = (h: Hit) => {
  const f = frac(h)
  return { left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%` }
}
/** Smaller things sit on top so they stay clickable over big blocks and photos. */
const ordered = computed(() => [...props.hits].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h))
const current = computed(() => props.hits.find(h => h.id === selected.value) ?? null)

const undo: string[] = []
const root = ref<HTMLElement>()
let drag: { id: string, r: FracRect, start: Composition, x0: number, y0: number, mode: 'move' | 'resize', moved: boolean } | null = null

function begin(e: PointerEvent, h: Hit, mode: 'move' | 'resize') {
  e.preventDefault()
  e.stopPropagation()
  selected.value = h.id
  drag = { id: h.id, r: frac(h), start: JSON.parse(JSON.stringify(comp.value)), x0: e.clientX, y0: e.clientY, mode, moved: false }
  ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (!drag || !root.value) return
  const rect = root.value.getBoundingClientRect()
  const dx = (e.clientX - drag.x0) / rect.width
  const dy = (e.clientY - drag.y0) / rect.height
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 3) return
  if (!drag.moved) { undo.push(JSON.stringify(drag.start)); drag.moved = true }
  comp.value = drag.mode === 'move'
    ? editElement(drag.start, drag.id, drag.r, dx, dy)
    : editElement(drag.start, drag.id, drag.r, 0, 0, Math.max(0.2, (drag.r.w + dx) / drag.r.w))
}
function end() { drag = null }

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    const prev = undo.pop()
    if (prev) { e.preventDefault(); comp.value = JSON.parse(prev) }
    return
  }
  if (!selected.value) return
  if ((e.key === 'Delete' || e.key === 'Backspace') && removable(selected.value)) {
    e.preventDefault()
    undo.push(JSON.stringify(comp.value))
    comp.value = removeElement(comp.value, selected.value)
    selected.value = null
    return
  }
  // Arrow keys nudge the selection (Shift for bigger steps).
  const step = e.shiftKey ? 0.02 : 0.004
  const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
  if (d && current.value) {
    e.preventDefault()
    undo.push(JSON.stringify(comp.value))
    comp.value = editElement(comp.value, current.value.id, frac(current.value), d[0]!, d[1]!)
  }
  if (e.key === 'Escape') selected.value = null
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
defineExpose({ canUndo: () => undo.length > 0 })
</script>

<template>
  <div ref="root" class="absolute inset-0 select-none" @pointerdown.self="selected = null">
    <button
      v-for="h in ordered" :key="h.id" type="button"
      class="absolute cursor-move rounded-[3px] outline-dashed outline-1 outline-transparent transition-[outline-color] hover:outline-white/70"
      :class="{ '!outline-2 !outline-solid !outline-[#ff7a45]': selected === h.id }"
      :style="box(h)" :aria-label="`Move ${h.label}`" :title="h.label"
      @pointerdown="begin($event, h, 'move')" @pointermove="move" @pointerup="end" @pointercancel="end"
    >
      <span v-if="selected === h.id" class="pointer-events-none absolute -top-6 left-0 whitespace-nowrap rounded bg-[#ff7a45] px-1.5 py-0.5 text-[11px] font-medium text-white">{{ h.label }}</span>
      <span
        v-if="selected === h.id && h.resizable"
        class="absolute -bottom-1.5 -right-1.5 size-3 cursor-nwse-resize rounded-sm border-2 border-white bg-[#ff7a45]"
        aria-hidden="true"
        @pointerdown="begin($event, h, 'resize')" @pointermove="move" @pointerup="end" @pointercancel="end"
      />
    </button>
  </div>
</template>
