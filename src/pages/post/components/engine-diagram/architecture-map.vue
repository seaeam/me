<script setup lang="ts">
import { computed, useId } from 'vue'
import { useFigureSelection } from '../use-figure-selection'
import type { ArchitectureMap, LocalizedText, MapNode } from './map-types'

const props = defineProps<{ map: ArchitectureMap; locale: 'zh' | 'en' }>()
const arrowId = useId()
const { active, selected, controls } = useFigureSelection()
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

const neighbors = computed(() => {
  const related = new Set<MapNode>()

  for (const { wires } of bands.value) {
    for (const { source, target } of wires) {
      if (source === current.value) related.add(target)
      if (target === current.value) related.add(source)
    }
  }

  return related
})

function lit(source: MapNode, target: MapNode) {
  return current.value === source || current.value === target
}
</script>

<template>
  <div class="map" :class="{ inspecting: current }">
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
        <strong>{{ current ? local(current.title) : local(map.title) }}</strong>
        <p>{{ local(current?.detail ?? map.overview) }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map {
  margin: 1rem 1.1rem 1.2rem;
  padding: 1rem 0.3rem;
  border-radius: 0.65rem;
  background-image: radial-gradient(
    circle,
    var(--rule) 0.7px,
    transparent 0.85px
  );
  background-size: 12px 12px;
}
.map-band {
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
}
.map-node {
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 0.45rem;
  min-width: 0;
  margin: 0 0.45rem;
  padding: 0.73rem 0.95rem;
  border: 1px solid var(--stroke);
  border-radius: 0.55rem;
  background: var(--wash);
  color: var(--fig-ink);
  text-align: start;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    opacity 0.2s;
}
.node-heading,
.node-fields {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  max-width: 100%;
}
.node-heading {
  line-height: 1.3;
}
.node-heading i {
  flex: none;
  font-size: 1.15rem;
  color: var(--tone);
}
.node-heading strong {
  font-size: 0.91rem;
  font-weight: 570;
  overflow-wrap: anywhere;
}
.node-fields {
  flex-wrap: wrap;
  gap: 0.25rem 0.42rem;
  font-family: 'DM Mono', monospace;
  font-size: 0.76rem;
  color: var(--tone);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.hub .map-node {
  margin-inline: 9%;
  padding-block: 0.9rem;
  justify-items: center;
  border-color: var(--stroke);
}
.hub .node-fields {
  justify-content: center;
}
.map-band:first-child .node-fields span,
.hub .node-fields span {
  padding: 0.1rem 0.4rem;
  border: 1px solid var(--stroke);
  border-radius: 0.3rem;
  background: var(--surface);
  color: var(--tone);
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
  border-color: var(--tone);
  box-shadow: 0 0 0 2px var(--wash);
}
.map-detail {
  min-height: 6.4rem;
}
@media (max-width: 580px) {
  .map {
    margin: 0.75rem 0.35rem;
  }
  .map-node {
    gap: 0.3rem;
    margin-inline: 0.2rem;
    padding: 0.55rem 0.45rem;
  }
  .node-heading {
    flex-wrap: wrap;
    gap: 0.25rem;
  }
  .node-heading strong {
    font-size: 0.81rem;
  }
  .node-fields {
    font-size: 0.7rem;
  }
  .hub .map-node {
    margin-inline: 4%;
  }
}
</style>
