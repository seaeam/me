<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const inset = ref(false)
const measuredHeight = 1098.52
const copyHeight = computed(() => measuredHeight - (inset.value ? 0 : 2))

const labels = {
  zh: {
    border: '1 px 边框',
    inset: '内描边',
    actors: ['预览页', '打印副本', '浏览器'],
    copy: '复制页面',
    wait: '等待字体和图片',
    measure: '复测副本',
    stop: '签名不同，停止导出',
    check: '逐栏校验',
    print: '打开打印窗口',
    blocked:
      '正文高约 1097.55 px。旧边框上下各占 1 px，副本装不下最后一行。此时浏览器还没进入打印模式。',
    passed:
      '内描边给正文留出了完整的 1098.52 px。这份样本的分页签名与预览一致，各栏的裁剪位置也通过了校验。',
  },
  en: {
    border: '1 px border',
    inset: 'Inset stroke',
    actors: ['Preview', 'Print copy', 'Browser'],
    copy: 'Copy pages',
    wait: 'Wait for fonts and images',
    measure: 'Measure the copy',
    stop: 'Signature mismatch. Stop export.',
    check: 'Check each region',
    print: 'Open the print dialog',
    blocked:
      'The content is about 1097.55 px tall. The old border takes a pixel off each end, leaving the last line outside the page. The browser has yet to enter print mode.',
    passed:
      'The inset stroke leaves the full 1098.52 px for content. In this sample the copy’s layout signature matches the preview’s, and each region clips the text in the expected place.',
  },
}

const copy = computed(() => labels[props.locale])

const events = computed(() => {
  const t = copy.value

  const events = [
    { action: t.copy, value: 'DOM', route: 'copy' },
    { action: t.wait, value: '', route: 'local' },
    {
      action: t.measure,
      value: copyHeight.value.toFixed(2) + ' px',
      route: 'local',
    },
  ]

  if (inset.value) {
    events.push(
      { action: t.check, value: '', route: 'local' },
      { action: t.print, value: 'print()', route: 'print' },
    )
  } else {
    events.push({ action: t.stop, value: '', route: 'stop' })
  }

  return events
})
</script>

<template>
  <div class="figure-controls">
    <button type="button" :aria-pressed="!inset" @click="inset = false">
      {{ copy.border }}
    </button>
    <button type="button" :aria-pressed="inset" @click="inset = true">
      {{ copy.inset }}
    </button>
  </div>
  <div class="sequence">
    <div class="participants" aria-hidden="true">
      <span v-for="actor in copy.actors" :key="actor">{{ actor }}</span>
    </div>
    <ol role="list">
      <li v-for="event in events" :key="event.action" :class="event.route">
        <div class="message">
          <span class="sr-only"
            >{{
              event.route === 'copy'
                ? copy.actors[0] + ' → ' + copy.actors[1]
                : event.route === 'print'
                  ? copy.actors[1] + ' → ' + copy.actors[2]
                  : copy.actors[1]
            }}
            ·
          </span>
          {{ event.action }}
          <code v-if="event.value">{{ event.value }}</code>
        </div>
        <div class="lifelines" aria-hidden="true">
          <span class="wire" />
        </div>
      </li>
    </ol>
  </div>
  <div class="fig-detail">
    <p aria-live="polite">{{ inset ? copy.passed : copy.blocked }}</p>
  </div>
</template>

<style scoped>
.sequence {
  --label: minmax(6.8rem, 32%);
  margin: 1rem 1.5rem;
}
.participants,
.sequence li {
  display: grid;
  grid-template-columns: var(--label) repeat(3, minmax(0, 1fr));
}
.participants span {
  text-align: center;
  font-size: 0.8rem;
  padding: 0.35rem 0.12rem;
  border-block: 1px solid var(--rule);
  background: var(--surface);
}
.participants span:first-child {
  grid-column: 2;
}
.sequence ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.message {
  min-width: 0;
  align-self: center;
  padding: 0.48rem 0.5rem 0.48rem 0;
  font-size: 0.82rem;
  line-height: 1.3;
}
.message code {
  display: block;
  color: var(--fig-muted);
  font:
    0.75rem/1.4 'DM Mono',
    monospace;
  margin-top: 0.15rem;
}
.lifelines {
  position: relative;
  grid-column: span 3;
  color: var(--fig-muted);
  min-height: 2.7rem;
  background: linear-gradient(to bottom, var(--rule) 60%, transparent 0)
    center / 1px 6px repeat-y;
}
.lifelines::before,
.lifelines::after {
  content: '';
  position: absolute;
  inset-block: 0;
  left: calc(100% / 6);
  border-left: 1px dashed var(--rule);
}
.lifelines::after {
  left: calc(500% / 6);
}
.wire {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 50%;
  width: calc(100% / 3);
  border-bottom: 1.5px solid currentColor;
}
.wire::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -3.5px;
  border-block: 3px solid transparent;
  border-left: 5px solid currentColor;
}
.copy .wire {
  left: calc(100% / 6);
}
.local .wire {
  top: calc(50% - 0.35rem);
  height: 0.7rem;
  width: min(1.5rem, 11%);
  border: 1.5px solid currentColor;
  border-left: 0;
  border-radius: 0 3px 3px 0;
}
.local .wire::after {
  right: auto;
  left: 0;
  border-left: 0;
  border-right: 5px solid currentColor;
}
.stop .message,
.stop .lifelines {
  color: var(--red);
}
.stop .wire {
  width: 0.7rem;
  height: 0.7rem;
  transform: translate(-50%, -50%);
  border: 0;
  background: var(--surface);
}
.stop .wire::before,
.stop .wire::after {
  content: '';
  position: absolute;
  inset: 50% 0 auto;
  border: 0;
  border-top: 2px solid currentColor;
  transform: rotate(45deg);
}
.stop .wire::after {
  transform: rotate(-45deg);
}
.print .lifelines,
.print .message {
  color: var(--teal);
}
@media (max-width: 580px) {
  .sequence {
    margin-inline: 1rem;
  }
}
</style>
