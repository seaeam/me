<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { focusRouteNode, useFigureSelection } from '../use-figure-selection'
import type { ArchitectureMap, LocalizedText, MapNode } from './map-types'

const props = defineProps<{ map: ArchitectureMap; locale: 'zh' | 'en' }>()
const board = ref<HTMLElement>()
const arrowId = useId()
const { active, selected, controls, pin } = useFigureSelection()
const nodes = computed(() => props.map.rows.flatMap((row) => row.nodes))

const current = computed(() =>
  active.value === null ? null : nodes.value[active.value],
)

function local(text: LocalizedText) {
  return typeof text === 'string' ? text : text[props.locale]
}

function connectorPath(start: number, end: number) {
  if (start === end) return `M${start} 0 V42`

  const bend = Math.sign(end - start) * Math.min(9, Math.abs(end - start) / 2)

  return [
    `M${start} 0 V13`,
    `Q${start} 22 ${start + bend} 22`,
    `H${end - bend}`,
    `Q${end} 22 ${end} 31 V42`,
  ].join(' ')
}

const bands = computed(() =>
  props.map.rows.map(({ nodes, links }, row) => {
    const next = props.map.rows[row + 1]

    const wires = (links ?? []).map(
      ({ from, to, outlet = 0, inlet = 0, label }) => {
        const source = nodes[from]
        const target = next.nodes[to]
        const start = (600 * (from + 0.5 + outlet)) / nodes.length
        const end = (600 * (to + 0.5 + inlet)) / next.nodes.length

        return {
          source,
          target,
          label,
          endPercent: end / 6,
          middle: (start + end) / 12,
          line: connectorPath(start, end),
        }
      },
    )

    return { nodes, wires }
  }),
)

const ports = computed(() =>
  bands.value.flatMap((band) =>
    band.wires.flatMap((wire) => {
      if (wire.target === current.value)
        return [
          {
            node: wire.source,
            direction: props.locale === 'zh' ? '输入' : 'Input',
            incoming: true,
          },
        ]
      if (wire.source === current.value)
        return [
          {
            node: wire.target,
            direction: props.locale === 'zh' ? '输出' : 'Output',
            incoming: false,
          },
        ]

      return []
    }),
  ),
)

const neighbors = computed(() => new Set(ports.value.map((port) => port.node)))

function follow(node: MapNode, event: MouseEvent) {
  const index = nodes.value.indexOf(node)

  pin(index)
  focusRouteNode(event, board.value, index)
}

function lit(source: MapNode, target: MapNode) {
  return current.value === source || current.value === target
}
</script>

<template>
  <div class="map-console">
    <div ref="board" class="map" :class="{ inspecting: current }">
      <template v-for="(band, row) in bands" :key="row">
        <div
          class="map-band"
          :class="{ hub: band.nodes.length === 1 }"
          :style="{ '--columns': band.nodes.length }">
          <button
            v-for="node in band.nodes"
            :key="local(node.title)"
            class="map-node"
            :class="[
              'tone-' + node.tone,
              { current: node === current, neighbor: neighbors.has(node) },
            ]"
            type="button"
            :aria-pressed="selected === nodes.indexOf(node)"
            v-on="controls(nodes.indexOf(node))">
            <span class="node-heading">
              <i :class="node.icon" aria-hidden="true" />
              <strong>{{ local(node.title) }}</strong>
            </span>
            <span class="node-fields">
              <span v-for="field in node.fields" :key="local(field)">
                <b v-if="field === node.emphasis">{{ local(field) }}</b>
                <template v-else>{{ local(field) }}</template>
              </span>
            </span>
          </button>
        </div>
        <div v-if="band.wires.length" class="wire-band">
          <svg role="group">
            <defs>
              <path :id="arrowId + '-' + row" d="M-3.5 -7 H3.5 L0 -1 Z" />
            </defs>
            <g
              v-for="wire in band.wires"
              :key="local(wire.source.title) + local(wire.target.title)"
              :class="['tone-' + wire.source.tone, { mirror: wire.label }]"
              :data-highlighted="lit(wire.source, wire.target)"
              role="img">
              <title>
                {{ local(wire.source.title) }} → {{ local(wire.target.title)
                }}{{ wire.label ? ' · ' + local(wire.label) : '' }}
              </title>
              <svg viewBox="0 0 600 44" preserveAspectRatio="none">
                <path :d="wire.line" class="wire-route" />
              </svg>
              <use
                :href="'#' + arrowId + '-' + row"
                :x="wire.endPercent + '%'"
                y="100%"
                fill="currentColor" />
            </g>
          </svg>
          <template
            v-for="wire in band.wires"
            :key="local(wire.target.title) + local(wire.source.title)">
            <span
              v-if="wire.label"
              class="wire-label"
              :class="{ lit: lit(wire.source, wire.target) }"
              :style="{ left: wire.middle + '%' }"
              >{{ local(wire.label) }}</span
            >
          </template>
        </div>
      </template>
    </div>
    <div
      class="fig-detail map-detail"
      :class="current && 'tone-' + current.tone"
      aria-live="polite">
      <div :key="active ?? 'overview'" class="fig-detail-body">
        <i :class="current?.icon ?? 'i-ph-git-merge'" aria-hidden="true" />
        <div>
          <strong>{{
            current ? local(current.title) : local(map.title)
          }}</strong>
          <p>{{ local(current?.detail ?? map.overview) }}</p>
          <div v-if="current" class="ports">
            <button
              v-for="port in ports"
              :key="local(port.node.title)"
              type="button"
              :aria-label="port.direction + ' · ' + local(port.node.title)"
              @click="follow(port.node, $event)">
              <i
                :class="
                  port.incoming ? 'i-ph-arrow-up-left' : 'i-ph-arrow-down-right'
                "
                aria-hidden="true" />{{ local(port.node.title) }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-console {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(12rem, 1fr);
  border-block: 1px solid var(--rule);
}
.map {
  --surface: #252525;
  --rule: #555;
  --fig-ink: white;
  --tone: #ddd;
  --post-lilac: #ddd;
  --teal: #eee;
  --blue: #eee;
  --red: #eee;
  --purple: #eee;
  --green: #eee;
  min-width: 0;
  padding: 1.3rem 0.6rem;
  background:
    radial-gradient(#444 0.7px, transparent 0.9px) 0 0/12px 12px,
    #202020;
}
.map-band {
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
}
.map-node {
  position: relative;
  display: grid;
  justify-items: start;
  align-content: center;
  gap: 0.35rem;
  min-width: 0;
  margin: 0 0.3rem;
  padding: 0.65rem 0.55rem;
  min-height: 3.35rem;
  text-align: left;
  border: 1px solid #797979;
  border-radius: 3px;
  background: #2a2a2a;
  color: #fff;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.node-heading {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 100%;
  line-height: 1.15;
}
.node-heading i {
  flex-shrink: 0;
}
.node-heading strong {
  font-size: 0.83rem;
  overflow-wrap: anywhere;
}
.node-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 0.42rem;
  font: 0.67rem/1.4 var(--mono);
  color: #cacaca;
  overflow-wrap: anywhere;
}
.hub .map-node {
  margin-inline: 15%;
  justify-items: center;
}
.hub .node-fields {
  justify-content: center;
}
.wire-band {
  position: relative;
  height: 2.3rem;
}
.wire-band svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.wire-band g {
  color: color-mix(in srgb, var(--tone) 65%, var(--rule));
  transition:
    opacity 0.2s,
    color 0.2s;
}
.wire-route {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4px;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.wire-band .mirror,
.wire-label {
  --tone: var(--post-lilac);
}
.mirror .wire-route {
  stroke-dasharray: 3 4;
}
.wire-label {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  padding: 0 0.38rem;
  border-radius: 0.25rem;
  background: var(--surface);
  color: var(--tone);
  font:
    0.72rem/1.5 'DM Mono',
    monospace;
  white-space: nowrap;
}
.inspecting .map-node:not(.current, .neighbor) {
  border-color: var(--rule);
  background: var(--surface);
}
.inspecting .wire-band g:not([data-highlighted='true']) {
  opacity: 0.42;
}
.wire-band g[data-highlighted='true'],
.wire-label.lit {
  color: var(--tone);
}
.wire-band g[data-highlighted='true'] .wire-route {
  stroke-width: 1.9px;
}
.map-node.current {
  border-color: white;
  color: #111;
  background: #fff;
}
.map-node.current .node-fields {
  color: #444;
}
.map-detail {
  border: 0 !important;
  min-width: 0;
  align-self: center;
}
.map-detail .fig-detail-body {
  display: block;
}
.map-detail .fig-detail-body > i {
  font-size: 1.5rem;
  margin-bottom: 0.5rem;
  border: 0;
}
.map-detail .fig-detail-body strong {
  display: block;
  font-size: 1.1rem;
}
.ports {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.8rem;
}
.ports button {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  border: 1px solid var(--rule);
  color: var(--fig-ink);
  font: 0.76rem/1.25 var(--mono);
  padding: 0.35rem 0.5rem;
}
@media (max-width: 650px) {
  .map-console {
    display: block;
  }
  .map {
    padding: 0.8rem 0.25rem;
  }
  .map-node {
    margin-inline: 0.18rem;
    padding: 0.45rem 0.35rem;
  }
  .node-heading {
    flex-wrap: wrap;
    gap: 0.2rem;
  }
  .node-heading strong {
    font-size: 0.78rem;
  }
  .map-detail .fig-detail-body > i {
    display: none;
  }
  .wire-band {
    height: 1.65rem;
  }
}
</style>
