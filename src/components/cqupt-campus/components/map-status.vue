<script setup lang="ts">
import { useCampusPage } from '../hooks/use-campus-page'

const {
  locale: { words },
  scene: { status, load },
} = useCampusPage()
</script>

<template>
  <p class="note" role="status" v-if="status !== 'ready'">
    <template v-if="status === 'loading'">{{
      words('正在加载校园地图…', 'Loading campus map…')
    }}</template>
    <template v-else-if="status === 'empty'">{{
      words('暂无可展示的校园地物。', 'No mapped campus features.')
    }}</template>
    <template v-else
      >{{
        status === 'graphics'
          ? words(
              '这幅地图需要 WebGL，请在浏览器中启用。',
              'This map requires WebGL. Enable it in your browser.',
            )
          : words('校园地图加载失败。', 'The campus map could not load.')
      }}
      <button type="button" @click="load">
        {{ words('重试', 'Retry') }}
      </button></template
    >
  </p>
</template>
