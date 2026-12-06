<script setup lang="ts">
import { ref } from 'vue'
import { placeName, siteLabel, landmarkKeys } from '../data/landmarks'
import { lookup } from '../data/page-lookups'
import { useCampusPage } from '../hooks/use-campus-page'

const {
  locale: { words, control, lang },
  scene: { figure, status, state, featured },
  routes: {
    routeNumber,
    routeSection,
    routeStations,
    stationId,
    sectionsOnLine,
    activeSection,
    sectionLabel,
    showLine,
    reverseLine,
    showStop,
    leaveLine,
    shuttleLines,
  },
} = useCampusPage()

const routeToggle = ref<HTMLButtonElement | null>(null)

function leaveRoute() {
  leaveLine(routeToggle.value)
}

function selectLine(event: Event) {
  if (event.target instanceof HTMLSelectElement) showLine(event.target.value)
}

function selectStop(event: Event) {
  if (event.target instanceof HTMLSelectElement) showStop(event.target.value)
}

const weekdays = [
  ['周一', 'Mon'],
  ['周二', 'Tue'],
  ['周三', 'Wed'],
  ['周四', 'Thu'],
  ['周五', 'Fri'],
  ['周六', 'Sat'],
  ['周日', 'Sun'],
]

function scrollSites(event: WheelEvent) {
  // Leave trackpad swipes, browser zoom and Shift-wheel to the browser.
  if (!event.deltaY || event.deltaX || event.ctrlKey || event.shiftKey) return

  const nav = event.currentTarget

  if (!(nav instanceof HTMLElement)) return

  const previous = nav.scrollLeft

  const unit =
    event.deltaMode === 2
      ? nav.clientWidth
      : event.deltaMode === 1
        ? nav.clientHeight
        : 1

  const right = Math.max(0, nav.scrollWidth - nav.clientWidth)
  const next = Math.max(0, Math.min(right, previous + event.deltaY * unit))

  if (next !== previous) {
    nav.scrollLeft = next
    event.preventDefault()
  }
}
</script>

<template>
  <header class="cap campus-caption">
    <span class="hi plate-clock">
      {{ words('图 2', 'Fig 2') }}
      <template v-if="status === 'ready'">
        ·
        <span v-if="state.dayType === 'holiday'"
          >{{ words('节假日', 'Holiday') }} ·
        </span>
        <span v-if="weekdays[state.weekday]">{{
          words(weekdays[state.weekday][0], weekdays[state.weekday][1]) + ' '
        }}</span><time>{{ state.clock }}</time
        ><span v-if="state.night"> · {{ words('夜间', 'night') }}</span
        ><span v-if="state.weather"> · {{ control(state.weather) }}</span>
      </template>
    </span>
    <nav
      class="sites"
      :aria-label="words('校园地标', 'Campus landmarks')"
      @wheel="scrollSites">
      <button
        ref="routeToggle"
        type="button"
        :disabled="!figure || !shuttleLines.length"
        :aria-label="words('校车站点', 'Shuttle stops')"
        :aria-expanded="Boolean(routeNumber)"
        @click="routeNumber ? leaveRoute() : showLine(1)">
        {{ words('校车站点', 'Shuttle stops') }}
      </button>
      <button
        v-for="p in featured"
        :key="p.id"
        :disabled="!figure"
        type="button"
        :title="placeName(p, lang) + ' (' + lookup(landmarkKeys, p.name) + ')'"
        :aria-keyshortcuts="lookup(landmarkKeys, p.name)"
        :aria-label="placeName(p, lang)"
        :aria-current="state.viewId === p.id"
        @click="figure?.locate(p.id, false)">
        {{ siteLabel(p, lang) }}
      </button>
    </nav>
    <div
      v-if="routeNumber"
      class="shuttle-selectors"
      @keydown.esc.stop="leaveRoute">
      <select
        :aria-label="words('校车线路', 'Shuttle route')"
        :value="routeNumber"
        @change="selectLine">
        <option v-for="(_, i) in shuttleLines" :key="i" :value="i + 1">
          {{ words(i + 1 + ' 号线', 'Line ' + (i + 1)) }}
        </option>
      </select>
      <select
        :aria-label="words('定位车站', 'Locate stop')"
        :value="stationId"
        @change="selectStop">
        <option value="">{{ words('全线站点', 'All stops') }}</option>
        <option v-for="(s, i) in routeStations" :key="s.id" :value="s.id">
          {{ i + 1 + ' · ' + words(s.name, s.english) }}
        </option>
      </select>
      <button
        type="button"
        :aria-label="words('切换行车方向', 'Reverse direction')"
        @click="reverseLine">
        {{ words('反向', 'Reverse') }}
      </button>
    </div>
    <small v-if="routeNumber" class="shuttle-section" aria-live="polite">
      <template v-if="activeSection">
        {{ words('模拟停靠 ·', 'Simulated stops ·') }}
        <select
          v-if="sectionsOnLine.length > 1"
          v-model.number="routeSection"
          :aria-label="words('模拟停靠区段', 'Simulated service section')"
          @change="showStop(stationId)">
          <option
            v-for="(section, i) in sectionsOnLine"
            :key="section.id"
            :value="i">
            {{ sectionLabel(section) }}
          </option>
        </select>
        <template v-else>{{ sectionLabel(activeSection) }}</template>
      </template>
      <template v-else>{{
        words('本线暂无模拟班次', 'No simulated service on this line')
      }}</template>
    </small>
  </header>
</template>
