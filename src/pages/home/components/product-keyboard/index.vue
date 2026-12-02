<script setup lang="ts">
import { useTemplateRef } from 'vue'
import signature from '@/assets/brand/signature.svg'
import { vContentLinks } from '@/directives/content-links'
import { useIdleKeys } from './idle'
import './style.css'

defineProps<{ html: string }>()

const board = useTemplateRef('board')
const { pointerInside, focusInside } = useIdleKeys(board)
</script>

<template>
  <div
    ref="board"
    class="product-keyboard"
    role="group"
    aria-label="seam 的产品键盘"
    @pointerenter="pointerInside = true"
    @pointerleave="pointerInside = false"
    @focusin="focusInside = true"
    @focusout="focusInside = false">
    <div v-content-links class="product-key-row" v-html="html" />
    <div class="decoration-keys">
      <button
        type="button"
        class="decoration-key signature-key"
        aria-label="轻敲 seam 签名键">
        <img :src="signature" alt="" draggable="false" />
      </button>
      <button
        type="button"
        class="decoration-key writing-key"
        aria-label="轻敲笔尖键">
        <i class="i-ph-pen-nib" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="decoration-key code-key"
        aria-label="轻敲代码键">
        <i class="i-ph-code-simple" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
