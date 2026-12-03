<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import signature from '@/assets/brand/signature.svg'
import { vContentLinks } from '@/directives/content-links'
import { useIdleKeys } from './idle'
import './style.css'

defineProps<{ html: string }>()

const board = useTemplateRef('board')
const { pointerInside, focusInside } = useIdleKeys(board)

onMounted(() => {
  const caps = [...board.value!.querySelectorAll<HTMLElement>('a, button')]
  const last = caps.length - 1
  const spacing = 300 / Math.max(last, 1)

  // 固定窗口两端，中间每个时段只分给一颗键，避免随机结果挤在一起。
  const delays = caps.map((_, index) => {
    if (index === 0 || index === last) return Math.round(index * spacing)

    return Math.round((index + (Math.random() - 0.5) / 2) * spacing)
  })

  for (const cap of caps) {
    const index = Math.floor(Math.random() * delays.length)
    const [delay] = delays.splice(index, 1)

    cap.style.setProperty('--seat-lag', `${delay}ms`)
  }
})
</script>

<template>
  <div
    ref="board"
    class="product-keyboard slide-enter"
    role="group"
    aria-label="seam 的产品键盘"
    @pointerenter="pointerInside = true"
    @pointerleave="pointerInside = false"
    @focusin="focusInside = true"
    @focusout="focusInside = false">
    <div v-content-links class="product-key-row" v-html="html" />
    <ul class="decoration-keys">
      <li>
        <button
          type="button"
          class="decoration-key signature-key"
          aria-label="轻敲 seam 签名键">
          <img :src="signature" alt="" draggable="false" />
        </button>
      </li>
      <li>
        <button
          type="button"
          class="decoration-key writing-key"
          aria-label="轻敲笔尖键">
          <i class="i-ph-pen-nib" aria-hidden="true" />
        </button>
      </li>
      <li>
        <button
          type="button"
          class="decoration-key code-key"
          aria-label="轻敲代码键">
          <i class="i-ph-code-simple" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>
