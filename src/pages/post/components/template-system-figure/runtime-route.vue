<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { focusRouteNode } from '../use-figure-selection'
import { templateSystemMap } from './template-system-map'
import type { LocalizedText } from '../engine-diagram/map-types'

const props = defineProps<{ locale: 'zh' | 'en' }>()

function local(value: LocalizedText) {
  return typeof value === 'string' ? value : value[props.locale]
}

// Coordinates are shared by the circuit paths and the HTML station buttons.
const levels = templateSystemMap.rows.map((row, level) =>
  row.nodes.map((node, column) => ({
    ...node,
    x: ((column + 0.5) * 100) / row.nodes.length,
    y: 11 + level * 26,
  })),
)

const nodes = levels.flat()
const arrowId = useId()

const wires = templateSystemMap.rows.flatMap((row, level) =>
  (row.links ?? []).map((link) => {
    const from = levels[level][link.from]
    const to = levels[level + 1][link.to]
    const mid = (from.y + to.y) / 2

    return {
      from,
      to,
      label: link.label,
      path: `M ${from.x} ${from.y} Q ${from.x} ${mid} ${(from.x + to.x) / 2} ${mid} T ${to.x} ${to.y}`,
    }
  }),
)

const board = ref<HTMLElement>()
const selected = ref(nodes.indexOf(levels[2][0]))
const current = computed(() => nodes[selected.value])

const ports = computed(() =>
  [
    {
      label: { zh: '输入', en: 'Inputs' },
      nodes: wires.filter((w) => w.to === current.value).map((w) => w.from),
    },
    {
      label: { zh: '输出', en: 'Outputs' },
      nodes: wires.filter((w) => w.from === current.value).map((w) => w.to),
    },
  ].filter((port) => port.nodes.length),
)

function follow(index: number, event: MouseEvent) {
  selected.value = index
  focusRouteNode(event, board.value, index)
}
</script>

<template>
  <div class="route-workbench">
    <div ref="board" class="route-board">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        role="group"
        :aria-label="locale === 'zh' ? '数据流向' : 'Data flow'">
        <defs>
          <marker
            :id="arrowId"
            viewBox="0 0 6 6"
            markerUnits="userSpaceOnUse"
            markerWidth="1.4"
            markerHeight="1.4"
            refX="3"
            refY="3"
            orient="auto">
            <polygon points="0,0 6,3 0,6" fill="#bbb" />
          </marker>
        </defs>
        <g
          v-for="(level, index) in levels"
          :key="index"
          aria-hidden="true"
          :transform="`translate(0 ${level[0].y})`">
          <g class="route-plane" :class="{ lifted: level.includes(current) }">
            <polygon
              class="plane-edge"
              points="4,-4 19,7 96,1 96,2.5 19,8.5 4,-2.5" />
            <polygon class="plane-top" points="4,-4 81,-10 96,1 19,7" />
            <path
              class="plane-mark"
              d="M8,-3.4 l3,-.2 M84,-6.6 l2,1.5 M20,5 l3,-.2" />
          </g>
        </g>
        <g
          v-for="wire in wires"
          :key="wire.path"
          role="img"
          :class="{ conducting: wire.from === current || wire.to === current }">
          <title>
            {{ local(wire.from.title) }} → {{ local(wire.to.title)
            }}{{ wire.label ? ' · ' + local(wire.label) : '' }}
          </title>
          <path :d="wire.path" :marker-mid="'url(#' + arrowId + ')'" />
          <path class="route-signal" :d="wire.path" pathLength="100" />
        </g>
      </svg>
      <button
        v-for="(node, index) in nodes"
        :key="index"
        type="button"
        :aria-pressed="index === selected"
        :style="{ left: node.x + '%', top: node.y + '%' }"
        @click="selected = index">
        <i :class="node.icon" aria-hidden="true" /><span>{{
          local(node.title)
        }}</span>
      </button>
    </div>
    <div class="route-inspector">
      <div aria-live="polite">
        <div class="route-symbol">
          <i :class="current.icon" aria-hidden="true" />
        </div>
        <h3>{{ local(current.title) }}</h3>
        <code>{{ current.fields.map(local).join(' · ') }}</code>
        <p :key="selected">{{ local(current.detail) }}</p>
      </div>
      <div v-for="port in ports" :key="port.label.en" class="route-port">
        <small>{{ port.label[locale] }}</small>
        <button
          v-for="node in port.nodes"
          :key="node.x + '-' + node.y"
          type="button"
          @click="follow(nodes.indexOf(node), $event)">
          {{ local(node.title) }} ↗
        </button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.route-workbench {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
}
.route-board {
  position: relative;
  min-height: 25rem;
  background-color: #1a1a1a;
  background-image: radial-gradient(#414141 0.65px, transparent 0.8px);
  background-size: 12px 12px;
  color: #fff;
}
svg {
  position: absolute;
  width: 100%;
  height: 100%;
  inset: 0;
}
path {
  stroke: #747474;
  fill: none;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
.route-plane {
  transition: transform 0.5s var(--ease);
}
.route-plane.lifted {
  transform: translateY(-1.25px);
}
.route-plane polygon {
  stroke-width: 0.8;
  vector-effect: non-scaling-stroke;
}
.plane-edge {
  fill: #121212;
  stroke: #626262;
}
.plane-top {
  fill: #292929;
  stroke: #686868;
  transition:
    fill 0.45s,
    stroke 0.45s;
}
.lifted .plane-top {
  fill: #414141;
  stroke: #aaa;
}
.plane-mark {
  stroke: #888;
  stroke-width: 0.8;
}
.conducting path {
  stroke: #ddd;
}
.route-signal {
  display: none;
}
.conducting .route-signal {
  display: block;
  stroke: #fff;
  stroke-width: 3;
  stroke-dasharray: 4 96;
  animation: signal 1.3s ease-out 2;
}
@keyframes signal {
  from {
    stroke-dashoffset: 100;
  }
  to {
    stroke-dashoffset: 0;
  }
}
.route-board button {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 31%;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 0.23rem;
  padding: 0.2rem;
  border: 0;
  background: none;
  color: #ddd;
  line-height: 1.18;
}
.route-board button i {
  font-size: 1rem;
  box-sizing: content-box;
  background-color: currentColor;
}
.route-board button::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 2rem;
  height: 2rem;
  background: #282828;
  border: 1px solid #777;
  border-radius: 50%;
  transform: translateX(-50%);
  z-index: -1;
  transition:
    background 0.3s,
    box-shadow 0.3s;
}
.route-board button i {
  margin: 0.26rem 0 0.3rem;
}
.route-board button span {
  font-size: 0.75rem;
  background: #1a1a1a;
  padding: 0.15rem 0.35rem;
  border-radius: 0.3rem;
}
.route-board button:hover::before {
  box-shadow: 0 0 0 4px #fff2;
}
.route-board button[aria-pressed='true']::before {
  background: #fff;
  box-shadow: 0 0 0 4px #fff2;
}
.route-board button[aria-pressed='true'] i {
  color: #171717;
}
.route-inspector {
  padding: clamp(1rem, 2.6vw, 1.65rem);
  align-self: center;
}
.route-symbol {
  font-size: 1.4rem;
}
.route-inspector h3 {
  font-size: 1.25rem;
  margin: 0.35rem 0;
}
.route-inspector code {
  color: var(--fig-muted);
  font-size: 0.72rem;
}
.route-inspector p {
  margin: 0.65rem 0 1rem;
  line-height: 1.65;
  font-size: 0.88rem;
  animation: fig-reveal 0.28s ease-out;
}
.route-port {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.22rem 0.5rem;
  border-top: 1px solid var(--rule);
  padding: 0.5rem 0;
}
.route-port small {
  color: var(--fig-muted);
  font-size: 0.7rem;
}
.route-port button {
  background: none;
  border: 0;
  color: inherit;
  font-size: 0.75rem;
  text-decoration: underline;
  text-underline-offset: 0.2rem;
  padding: 0.24rem;
}
@media (max-width: 640px) {
  .route-workbench {
    grid-template-columns: 1fr;
  }
  .route-board {
    min-height: 20rem;
  }
  .route-inspector {
    padding: 1.15rem;
  }
  .route-symbol {
    display: none;
  }
}
</style>
