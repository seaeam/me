<script setup lang="ts">
import { useCampusPage } from '../hooks/use-campus-page'

const {
  locale: { words, control },
  selection: { card },
} = useCampusPage()
</script>

<template>
  <aside
    class="card selection"
    id="card"
    role="region"
    :aria-label="words('选中详情', 'Selection details')"
    hidden>
    <div class="head">
      <span id="cardKind"></span
      ><button
        id="cardClose"
        :aria-label="words('关闭详情', 'Close details')"
        :title="control('Close (Esc)')">
        ×
      </button>
    </div>
    <div class="title" id="cardTitle"></div>
    <div class="status" id="cardStatus" :hidden="!card?.status"></div>
    <div class="bar" id="cardBar" hidden>
      <span></span>
      <div><i></i></div>
    </div>
    <dl id="cardRows" :hidden="!card?.rows.length"></dl>
    <div class="foot" id="cardFoot">
      <button
        id="cardFollow"
        aria-pressed="false"
        :title="control('Follow (F)')">
        {{ control('Follow') }}
      </button>
    </div>
  </aside>
</template>
