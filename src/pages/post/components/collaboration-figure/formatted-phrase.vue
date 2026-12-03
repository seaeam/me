<script setup lang="ts">
defineProps<{
  text: string
  bold: boolean
  placeholder?: string
  empty?: boolean
}>()
</script>

<template>
  <span class="formatted-phrase" :class="{ bold, empty }">
    <span class="phrase-ink" :data-text="text" aria-hidden="true"></span>
    <span
      v-if="placeholder"
      class="empty-ink"
      :data-text="placeholder"
      aria-hidden="true"></span>
    <span class="spoken"
      ><template v-if="empty">{{ placeholder }}</template
      ><strong v-else-if="bold">{{ text }}</strong
      ><template v-else>{{ text }}</template></span
    >
  </span>
</template>

<style scoped>
.formatted-phrase {
  position: relative;
  display: inline-grid;
  grid-template-columns: minmax(0, 1fr);
  max-width: 100%;
  vertical-align: top;
}
.phrase-ink,
.empty-ink {
  grid-area: 1 / 1;
  min-width: 0;
  transition: opacity 0.22s ease-in-out;
}
.phrase-ink {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
.empty-ink,
.empty .phrase-ink {
  opacity: 0;
}
.empty-ink::before {
  content: attr(data-text);
  font-weight: 400;
}
.empty .empty-ink {
  opacity: 1;
}
.phrase-ink::before,
.phrase-ink::after {
  content: attr(data-text);
  grid-area: 1 / 1;
  transition: opacity 0.2s ease-in-out;
}
.phrase-ink::before {
  font-weight: 400;
}
.phrase-ink::after {
  font-weight: 760;
  opacity: 0;
}
.bold .phrase-ink::before {
  opacity: 0;
}
.bold .phrase-ink::after {
  opacity: 1;
}
.spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
