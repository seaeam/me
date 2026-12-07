<script setup lang="ts">
import CampusCaption from './components/campus-caption.vue'
import MapTools from './components/map-tools.vue'
import ShuttlePins from './components/shuttle-pins.vue'
import SelectionPanel from './components/selection-panel.vue'
import MapStatus from './components/map-status.vue'
import CampusCredits from './components/campus-credits.vue'
import { provideCampusPage } from './hooks/use-campus-page'

const {
  locale: { words, control },
  scene: { canvas, land, surfaceVersion },
  selection: { readout },
} = provideCampusPage()
</script>

<template>
  <main>
    <figure aria-labelledby="campus-title">
      <h1 id="campus-title" class="visually-hidden">
        {{ words('重庆邮电大学', 'CQUPT') }}
      </h1>
      <CampusCaption />
      <div id="stage" class="stage">
        <div :key="surfaceVersion" class="campus-viewport">
          <canvas ref="land" aria-hidden="true" class="land" />
          <canvas
            id="view"
            ref="canvas"
            tabindex="0"
            role="img"
            aria-describedby="campus-readout"
            :aria-label="
              words(
                '重邮校园轴测地图。方向键平移，回车查看画面中心的物件，加减号缩放，0 键总览，空格暂停，N 快进，方括号切换车辆，F 跟随，Esc 关闭详情，数字键定位地标。',
                'Isometric campus map. Arrow keys pan, Enter inspects the centre, plus and minus zoom, and 0 resets. Space pauses, N skips six hours, brackets cycle vehicles, F follows, Escape closes details and numeric keys select landmarks.',
              )
            " />
        </div>
        <MapTools />
        <div class="tag hover" id="tagHover" hidden></div>
        <div class="tag" id="tagSel" hidden></div>
        <div class="tag stop" id="tagStop" hidden></div>
        <ShuttlePins />
        <SelectionPanel />
        <MapStatus />
      </div>
      <footer class="cap">
        <span class="fine">{{
          control('Drag to pan · scroll to zoom · click anything')
        }}</span>
        <span class="coarse">{{
          control('Drag to pan · pinch to zoom · tap anything')
        }}</span>
        <span class="keyboard-hint">{{
          words(
            '方向键平移 · 加减号缩放 · 回车查看中心物件',
            'Arrows to pan · +/− to zoom · Enter to inspect centre',
          )
        }}</span>
        <CampusCredits />
        <output
          id="campus-readout"
          class="hi readout"
          aria-live="off"
          :title="readout"
          >{{ readout }}</output
        >
      </footer>
    </figure>
  </main>
</template>
