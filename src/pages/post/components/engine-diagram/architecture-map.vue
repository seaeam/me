<script setup lang="ts">
import { computed, ref, shallowRef, useId, watch } from 'vue'
import { useFigureSelection } from '../use-figure-selection'
import TemplateSpecimen from './template-specimen.vue'
import SyncReceipts from './sync-receipts.vue'
import { linkTravelMs, traceEdit } from './trace-edit'
import type { AtlasNode, LocalizedText, RouteAtlas } from './map-types'
import './route-atlas.css'

const props = defineProps<{ map: RouteAtlas; locale: 'zh' | 'en' }>()
const board = ref<HTMLElement>()
const duplex = computed(() => props.map.plate === 'duplex')
const arrowId = useId()
const { active, selected, controls, pin } = useFigureSelection()

// Each node row shares its column centres with the wire band below it.
function columnX(index: number, count: number, port = 0) {
  return ((index + 0.5 + port) * 600) / count
}

const stations = computed(() =>
  props.map.rows.flatMap((row, level) =>
    row.nodes.map((node, column) => ({
      node,
      position: node.point
        ? { left: node.point[0] / 6 + '%', top: node.point[1] / 5 + '%' }
        : {
            left: columnX(column, row.nodes.length) / 6 + '%',
            gridRow: level * 2 + 1,
          },
    })),
  ),
)

const nodes = computed(() => stations.value.map(({ node }) => node))

const current = computed(() =>
  active.value === null ? null : nodes.value[active.value],
)

function local(text: LocalizedText) {
  return typeof text === 'string' ? text : text[props.locale]
}

const wireRows = computed(() =>
  props.map.rows.slice(0, -1).map((row, level) => {
    const next = props.map.rows[level + 1]

    return (row.links ?? []).map((link) => {
      const source = row.nodes[link.from]
      const target = next.nodes[link.to]

      const [x, y] = source.point ?? [
        columnX(link.from, row.nodes.length, link.outlet),
        0,
      ]

      const [endX, endY] = target.point ?? [
        columnX(link.to, next.nodes.length, link.inlet),
        500,
      ]

      const midX = (x + endX) / 2
      const midY = (y + endY) / 2

      const path = duplex.value
        ? `M${x} ${y} H${x + 22} C${midX} ${y} ${midX} ${endY} ${endX - 30} ${endY} H${endX}`
        : `M${x} 0 C${x} 240 ${endX} 240 ${endX} 380 V${endY}`

      return {
        ...link,
        key: `${level}-${link.from}-${link.to}`,
        source,
        target,
        path,
        endX,
        endY,
        midX,
        midY,
      }
    })
  }),
)

const wires = computed(() => wireRows.value.flat())

const wireLayers = computed(() =>
  duplex.value ? [wires.value] : wireRows.value,
)

const previous = shallowRef<AtlasNode | null>(null)

watch(current, (_, before) => {
  previous.value = before
})

const crossing = computed(() => {
  if (!current.value || !previous.value) return null

  const from = previous.value
  const to = current.value

  const wire = wires.value.find(
    ({ source, target }) =>
      (source === from && target === to) || (source === to && target === from),
  )

  return wire ? { from, to, wire, reverse: wire.source === to } : null
})

function lit(source: AtlasNode, target: AtlasNode) {
  return current.value === source || current.value === target
}

function isNeighbor(node: AtlasNode) {
  return wires.value.some(
    ({ source, target }) =>
      (source === current.value && target === node) ||
      (target === current.value && source === node),
  )
}

function walk(event: KeyboardEvent, node: AtlasNode) {
  const row = props.map.rows.find((row) => row.nodes.includes(node))!
  const column = row.nodes.indexOf(node)
  let target: AtlasNode | undefined

  const keys = duplex.value
    ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
    : ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

  switch (event.key) {
    case keys[0]:
      target = wires.value.find((wire) => wire.target === node)?.source
      break
    case keys[1]:
      target = wires.value.find((wire) => wire.source === node)?.target
      break
    case keys[2]:
      target = row.nodes[column - 1]
      break
    case keys[3]:
      target = row.nodes[column + 1]
      break
    default:
      return
  }

  event.preventDefault()
  if (!target) return

  const index = nodes.value.indexOf(target)

  pin(index)
  focusStation(index)
}

function focusStation(index: number) {
  board.value
    ?.querySelector<HTMLButtonElement>(`[data-node-index="${index}"]`)
    ?.focus({ preventScroll: true })
}

const outputStart = computed(() => nodes.value.length - 3)

const proofMode = computed(() => {
  const output = [active.value, selected.value].find(
    (index) => index !== null && index >= outputStart.value,
  )

  return output == null ? 0 : output - outputStart.value
})

const preferredInput = ref(0)

watch(
  selected,
  (index) => {
    if (duplex.value && (index === 0 || index === 1))
      preferredInput.value = index
  },
  { flush: 'sync' },
)

const trace = computed(() =>
  duplex.value && current.value
    ? traceEdit(
        wires.value,
        props.map.rows[0].nodes,
        current.value,
        preferredInput.value,
      )
    : null,
)

const transmission = computed(() => trace.value?.route)

const launching = computed(
  () => duplex.value && (active.value === 0 || active.value === 1),
)

const receivers = computed(() =>
  props.map.rows.at(-1)!.nodes.map((node) => ({
    changed: trace.value?.after.has(node) ?? false,
    delay: launching.value ? (trace.value?.arrival.get(node) ?? 0) : 0,
  })),
)

const traceLabels = {
  zh: ['追踪项目名修改', '追踪加粗修改'],
  en: ['Trace the name edit', 'Trace the bold edit'],
}

function toggleTrace(index: number) {
  pin(selected.value === index ? null : index)
}
</script>

<template>
  <div class="route-atlas" :data-plate="map.plate">
    <div ref="board" class="atlas-scene">
      <TemplateSpecimen
        v-if="!duplex"
        :locale="locale"
        :mode="proofMode"
        :node="current ?? undefined"
        @inspect="pin(outputStart + $event)" />
      <div
        v-else
        class="signal-inputs"
        role="group"
        :aria-label="locale === 'zh' ? '追踪编辑' : 'Trace an edit'">
        <span>{{ locale === 'zh' ? '追踪编辑' : 'Trace an edit' }}</span>
        <button
          v-for="(label, index) in traceLabels[locale]"
          :key="label"
          type="button"
          :aria-label="label"
          :aria-pressed="selected === index"
          @click="toggleTrace(index)">
          <i :class="nodes[index].icon" aria-hidden="true" />
          {{
            index === 0
              ? locale === 'zh'
                ? '加上“门店”'
                : 'Add “Store”'
              : locale === 'zh'
                ? '加粗文字'
                : 'Bold text'
          }}
        </button>
      </div>
      <div class="atlas-print">
        <div v-if="duplex" class="signal-columns" aria-hidden="true">
          <span
            v-for="part in locale === 'zh'
              ? ['编辑', '文档', '分发', '结果']
              : ['Edit', 'Document', 'Dispatch', 'Result']"
            :key="part"
            >{{ part }}</span
          >
        </div>
        <div
          class="atlas-board"
          :class="{
            inspecting: current,
            tracing: transmission?.size,
            launching,
          }"
          :style="{ '--flight': linkTravelMs + 'ms' }">
          <svg
            v-for="(row, level) in wireLayers"
            :key="level"
            class="atlas-wires"
            :style="{ gridRow: level * 2 + 2 }"
            role="group"
            :aria-label="locale === 'zh' ? '数据流向' : 'Data flow'">
            <defs v-if="level === 0">
              <path
                :id="arrowId"
                :d="duplex ? 'M-6 -3.5 V3.5 L0 0 Z' : 'M-3.5 -6 H3.5 L0 0 Z'" />
            </defs>
            <g
              v-for="wire in row"
              :key="wire.key"
              :class="{ mirror: wire.label }"
              :data-highlighted="lit(wire.source, wire.target)"
              :data-transmitting="transmission?.has(wire) ?? false"
              role="img">
              <title>
                {{ local(wire.source.title) }} → {{ local(wire.target.title)
                }}{{ wire.label ? ' · ' + local(wire.label) : '' }}
              </title>
              <svg viewBox="0 0 600 500" preserveAspectRatio="none">
                <path class="atlas-line" :d="wire.path" />
                <path
                  v-if="
                    launching
                      ? transmission?.has(wire)
                      : crossing
                        ? crossing.wire === wire
                        : lit(wire.source, wire.target)
                  "
                  :key="selected + '/' + active"
                  class="atlas-pulse"
                  :style="{
                    animationDelay: launching
                      ? (transmission?.get(wire) ?? 0) + 'ms'
                      : undefined,
                  }"
                  :class="{
                    returning: !launching && crossing?.reverse,
                  }"
                  pathLength="100"
                  :d="wire.path" />
              </svg>
              <use
                class="atlas-arrow"
                :href="'#' + arrowId"
                :x="wire.endX / 6 + '%'"
                :y="wire.endY / 5 + '%'"
                fill="currentColor" />
            </g>
          </svg>
          <template v-for="wire in wires" :key="wire.key">
            <span
              v-if="wire.label"
              class="atlas-delay"
              :style="{ left: wire.midX / 6 + '%', top: wire.midY / 5 + '%' }"
              >{{ local(wire.label) }}</span
            >
          </template>
          <button
            v-for="({ node, position }, index) in stations"
            :key="index"
            class="map-node station"
            type="button"
            :data-node-index="index"
            :aria-label="local(node.title)"
            :class="{
              current: current === node,
              neighbor: isNeighbor(node),
              renderer: node.tag === 'renderer',
            }"
            :style="position"
            :aria-pressed="index === selected"
            @keydown="walk($event, node)"
            v-on="controls(index)">
            <span class="atlas-mark" aria-hidden="true"
              ><i :class="node.icon"
            /></span>
            <span class="atlas-tag">{{ local(node.tag) }}</span>
            <span class="atlas-sr"
              >{{ local(node.title) }} ·
              {{ node.fields.map(local).join(' · ') }}</span
            >
          </button>
        </div>
      </div>
      <SyncReceipts
        v-if="duplex"
        :locale="locale"
        :origin="trace?.origin ?? null"
        :preview="receivers[0]"
        :form="receivers[1]"
        :editor="receivers[2]" />
    </div>
    <div class="atlas-note" aria-live="polite" aria-atomic="true">
      <strong
        v-if="crossing"
        class="atlas-itinerary"
        :aria-label="locale === 'zh' ? '经过的节点' : 'Last connection'"
        >{{ local(crossing.from.title) }} →
        {{ local(crossing.to.title) }}</strong
      >
      <strong v-else>{{ local(current?.title ?? map.title) }}</strong>
      <p :key="active ?? 'overview'">
        {{ local(current?.detail ?? map.overview) }}
      </p>
    </div>
  </div>
</template>
