<script setup lang="ts">
import { computed, ref, useId } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const step = ref(0)
const marker = useId()

const events = [
  { from: 0, to: 1, signal: 'invalidate(47)' },
  { from: 1, to: 2, signal: 'listEvents(42)' },
  { from: 2, to: 1, signal: '43 … 47' },
  { from: 0, to: 1, signal: 'invalidate(47)' },
]

const labels = {
  zh: {
    actors: ['实时频道', '审阅端', '事件日志'],
    actions: [
      '送达通知 47',
      '读取遗漏事件',
      '应用返回的线程',
      '再次送达 47',
      '重新演示',
    ],
    details: [
      '本例中，审阅端在断线前处理到了 42。',
      '通知里只有变更提示。审阅端还没读到回复，游标仍是 42。',
      '从已处理的 42 往后读，可以一起取回断线期间漏掉的回复。',
      '客户端应用 43 到 47 的事件和对应线程，评论面板显示新回复。',
      '47 已经处理过。这次通知被忽略，回复只显示一次。',
    ],
  },
  en: {
    actors: ['Realtime', 'Review client', 'Event log'],
    actions: [
      'Deliver notice 47',
      'Fetch missed events',
      'Apply returned threads',
      'Deliver 47 again',
      'Replay',
    ],
    details: [
      'In this example the reviewer had processed event 42 before going offline.',
      'The notification only signals a change. The client has yet to read the reply, so its cursor stays at 42.',
      'Reading forward from 42 also retrieves replies missed during the disconnect.',
      'The client applies events 43 through 47 and the returned threads. The new reply appears in the panel.',
      'The client has already processed 47. The duplicate is ignored and the reply appears once.',
    ],
  },
}

const copy = computed(() => labels[props.locale])
</script>

<template>
  <div class="sequence">
    <div class="actors" aria-hidden="true">
      <span v-for="name in copy.actors" :key="name">{{ name }}</span>
    </div>
    <ol role="list">
      <li
        v-for="(event, i) in events"
        :key="i"
        :aria-current="step === i + 1 ? 'step' : undefined"
        :class="{ done: step > i }">
        <span class="sr-only"
          >{{ copy.actors[event.from] }} → {{ copy.actors[event.to] }}</span
        >
        <span
          class="signal"
          :style="{ left: ((event.from + event.to + 1) / 6) * 100 + '%' }"
          >{{ event.signal }}</span
        >
        <svg height="12" width="100%" aria-hidden="true">
          <defs v-if="i === 0">
            <marker
              :id="marker"
              markerUnits="userSpaceOnUse"
              markerWidth="6"
              markerHeight="6"
              refX="6"
              refY="3"
              orient="auto">
              <path d="M0 0 L6 3 L0 6 Z" fill="context-stroke" />
            </marker>
          </defs>
          <line
            :x1="((event.from + 0.5) / 3) * 100 + '%'"
            :x2="((event.to + 0.5) / 3) * 100 + '%'"
            y1="6"
            y2="6"
            stroke="currentColor"
            stroke-width="1.25"
            :marker-end="'url(#' + marker + ')'" />
        </svg>
      </li>
    </ol>
  </div>
  <div class="fig-detail step-detail">
    <div aria-live="polite" aria-atomic="true">
      <code
        >lastEventSeq = <output>{{ step < 3 ? 42 : 47 }}</output></code
      >
      <p>{{ copy.details[step] }}</p>
    </div>
    <button
      class="fig-action"
      type="button"
      @click="step = (step + 1) % copy.actions.length">
      {{ copy.actions[step] }}
    </button>
  </div>
</template>
<style scoped>
.sequence {
  margin: 1.1rem 1.4rem;
}
.actors {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  text-align: center;
  font-size: 0.82rem;
  color: var(--fig-ink);
  border-block: 1px solid var(--rule);
}
.actors span {
  padding: 0.4rem 0.15rem;
}
.sequence ol {
  position: relative;
  margin: 0;
  padding: 0.4rem 0;
  list-style: none;
  background: linear-gradient(to bottom, var(--rule) 60%, transparent 0)
    center / 1px 6px repeat-y;
}
.sequence ol::before,
.sequence ol::after {
  content: '';
  position: absolute;
  inset-block: 0;
  left: calc(100% / 6);
  border-left: 1px dashed var(--rule);
}
.sequence ol::after {
  left: calc(500% / 6);
}
.sequence li {
  position: relative;
  height: 2.55rem;
  color: var(--fig-muted);
}
.signal {
  position: absolute;
  transform: translateX(-50%);
  top: 0.2rem;
  background: var(--surface);
  font:
    0.8rem/1.5 'DM Mono',
    monospace;
  white-space: nowrap;
}
.sequence svg {
  position: absolute;
  bottom: 0.18rem;
  left: 0;
}
.sequence li.done {
  color: var(--fig-ink);
}
.sequence li[aria-current='step'],
output {
  color: var(--teal);
  font-weight: 600;
}
.step-detail {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.65rem;
}
.step-detail > div {
  flex: 1 1 17rem;
}
.step-detail code {
  font-size: 0.82rem;
}
@media (max-width: 520px) {
  .sequence {
    margin: 1rem;
  }
}
</style>
