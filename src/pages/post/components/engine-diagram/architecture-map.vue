<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useId, watch } from 'vue'
import { useFigureSelection } from '../use-figure-selection'
import TemplateSpecimen from './template-specimen.vue'
import SyncReceipts from './sync-receipts.vue'
import { linkTravelMs, traceEdit } from './trace-edit'
import type { AtlasNode, LocalizedText, RouteAtlas } from './map-types'
import './route-atlas.css'

const props = defineProps<{ map: RouteAtlas; locale: 'zh' | 'en' }>()
const board = ref<HTMLElement>()
const indexList = ref<HTMLDetailsElement>()
const duplex = computed(() => props.map.plate === 'duplex')
const arrowId = useId()
const { active, selected, controls, pin } = useFigureSelection()
const nodes = computed(() => props.map.rows.flatMap((row) => row.nodes))

const current = computed(() =>
  active.value === null ? null : nodes.value[active.value],
)

function local(text: LocalizedText) {
  return typeof text === 'string' ? text : text[props.locale]
}

function position(node: AtlasNode) {
  if (!node.point) return

  return { left: node.point[0] / 6 + '%', top: node.point[1] / 5 + '%' }
}

const wires = computed(() =>
  props.map.rows.flatMap((row, level) =>
    (row.links ?? []).map((link) => ({
      ...link,
      key: `${level}-${link.from}-${link.to}`,
      source: row.nodes[link.from],
      target: props.map.rows[level + 1].nodes[link.to],
      level,
    })),
  ),
)

const segments = computed(() =>
  wires.value.flatMap((wire) => {
    const start = wire.source.point
    const end = wire.target.point

    if (!start || !end) return []

    const horizontal = duplex.value
    const x = start[0] + (horizontal ? 0 : (wire.outlet ?? 0) * 58)
    const y = start[1] + (horizontal ? 0 : 18)
    const endX = end[0] + (horizontal ? 0 : (wire.inlet ?? 0) * 58)
    const endY = end[1]
    const midX = (x + endX) / 2
    const midY = (y + endY) / 2

    const path = horizontal
      ? `M${x} ${y} H${x + 22} C${midX} ${y} ${midX} ${endY} ${endX - 30} ${endY} H${endX}`
      : `M${x} ${y} C${x} ${midY + 5} ${endX} ${midY - 5} ${endX} ${endY - 34} V${endY}`

    return [{ wire, path, endX, endY, midX, midY }]
  }),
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

const ports = computed(() =>
  wires.value.flatMap((wire) => {
    if (wire.target === current.value)
      return [{ node: wire.source, incoming: true }]
    if (wire.source === current.value)
      return [{ node: wire.target, incoming: false }]

    return []
  }),
)

const neighbors = computed(() => new Set(ports.value.map((port) => port.node)))

function lit(source: AtlasNode, target: AtlasNode) {
  return current.value === source || current.value === target
}

function follow(node: AtlasNode, event: MouseEvent) {
  const index = nodes.value.indexOf(node)

  pin(index)
  if (indexList.value) indexList.value.open = false
  if (!event.detail) focusStation(index)
}

async function showIndex(event: MouseEvent) {
  const index = active.value

  pin(null)
  if (indexList.value) indexList.value.open = true
  if (index === null) return

  await nextTick()
  if (!event.detail) indexList.value?.querySelectorAll('button')[index]?.focus()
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

function indexLabel(node: AtlasNode) {
  const title = local(node.title)

  if (props.map.rows[0].nodes.includes(node))
    return props.locale === 'zh'
      ? '从' + title + '开始追踪'
      : 'Trace from ' + title

  return props.locale === 'zh' ? '定位到' + title : 'Locate ' + title
}

function direction(incoming: boolean) {
  if (incoming) return props.locale === 'zh' ? '输入' : 'Input'

  return props.locale === 'zh' ? '输出' : 'Output'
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
            class="atlas-wires"
            role="group"
            :aria-label="locale === 'zh' ? '数据流向' : 'Data flow'">
            <defs>
              <path
                :id="arrowId"
                :d="duplex ? 'M-6 -3.5 V3.5 L0 0 Z' : 'M-3.5 -6 H3.5 L0 0 Z'" />
            </defs>
            <g
              v-for="{ wire, path, endX, endY } in segments"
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
                <path class="atlas-line" :d="path" />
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
                  :d="path" />
              </svg>
              <use
                class="atlas-arrow"
                :href="'#' + arrowId"
                :x="endX / 6 + '%'"
                :y="endY / 5 + '%'"
                fill="currentColor" />
            </g>
          </svg>
          <template v-for="{ wire, midX, midY } in segments" :key="wire.key">
            <span
              v-if="wire.label"
              class="atlas-delay"
              :style="{ left: midX / 6 + '%', top: midY / 5 + '%' }"
              >{{ local(wire.label) }}</span
            >
          </template>
          <button
            v-for="(node, index) in nodes"
            :key="index"
            class="map-node station"
            type="button"
            :data-node-index="index"
            :aria-label="local(node.title)"
            :class="{
              current: current === node,
              neighbor: neighbors.has(node),
              renderer: node.tag === 'renderer',
            }"
            :style="position(node)"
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
    <div class="atlas-note">
      <div class="atlas-note-text" aria-live="polite" aria-atomic="true">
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
      <div v-if="current" class="ports">
        <button
          v-for="port in ports"
          :key="local(port.node.title)"
          type="button"
          :aria-label="
            direction(port.incoming) + ' · ' + local(port.node.title)
          "
          @click="follow(port.node, $event)">
          <i
            :class="
              port.incoming ? 'i-ph-arrow-up-left' : 'i-ph-arrow-down-right'
            "
            aria-hidden="true" />
          {{ local(port.node.title) }}
        </button>
      </div>
      <div class="atlas-directory">
        <details v-show="!current" ref="indexList">
          <summary>
            {{ locale === 'zh' ? '节点索引' : 'Node index' }}
            <i class="i-ph-caret-down" aria-hidden="true" />
          </summary>
          <ol class="starts">
            <li v-for="(node, index) in nodes" :key="index">
              <button
                type="button"
                :aria-label="indexLabel(node)"
                @click="follow(node, $event)">
                <i :class="node.icon" aria-hidden="true" />{{
                  local(node.title)
                }}
              </button>
            </li>
          </ol>
        </details>
        <button
          v-if="current"
          type="button"
          class="atlas-return"
          :aria-label="locale === 'zh' ? '返回节点索引' : 'Back to node index'"
          @click="showIndex">
          {{ locale === 'zh' ? '返回节点索引' : 'Back to node index' }}
        </button>
      </div>
    </div>
  </div>
</template>
