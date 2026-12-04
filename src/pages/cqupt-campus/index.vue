<script setup>
import {
  computed,
  onMounted,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { makeTraffic, activityNames } from './simulation'
import { makeCampus } from './model'
import { yardText } from '../post/components/factory-yard/i18n'
import { configure } from '../post/components/factory-yard/platform'
import {
  bindPanel,
  palette,
  present,
} from '../post/components/factory-yard/presentation'
import { labels, placeName, siteLabel } from './landmarks'
import terrain from './terrain.csv?raw'
import canopy from './cover.txt?raw'

const lang = ref(
  new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'zh',
)

const canvas = ref()
const land = ref()
const status = ref('loading')
const active = shallowRef(null)
const landmarks = shallowRef([])

const state = shallowRef({
  clock: '10:00',
  paused: false,
  night: false,
  following: false,
})

const actorState = computed(
  () => activityNames[state.value.activity]?.[zh.value ? 0 : 1] ?? '',
)

const figure = shallowRef(null)
const loading = new AbortController()
const zh = computed(() => lang.value === 'zh')
const words = (cn, en) => (zh.value ? cn : en)

const control = (english) => yardText(english, lang.value)

function mobileKind(kind) {
  if (kind === 'shuttle') return words('校车', 'Shuttle')
  if (['car', 'van', 'cycle'].includes(kind)) return words('车辆', 'Vehicle')
  if (kind === 'ball') return words('运动器材', 'Sports equipment')

  return words('人物', 'Person')
}

const title = computed(() =>
  words('重庆邮电大学', 'Chongqing University of Posts and Telecommunications'),
)

const featured = computed(() =>
  labels
    .map((name) => landmarks.value.find((p) => p.name === name))
    .filter(Boolean),
)

const heightNote = computed(() => {
  const p = active.value

  if (!p) return ''
  if (p.name === '重庆邮电大学雨红莲')
    return words(
      '外墙的砖缝、多格窗、挑檐和白字铭牌参考了雨红莲的实景照片。屋脊高度和窗距为估算。',
      'Brickwork, divided windows, overhanging eaves and the white nameplate follow the exterior photograph. Roof pitch and window spacing are estimated.',
    )
  if (p.kind === 'sport')
    return words(
      '场地轮廓取自公开地图，划线为示意。',
      'Mapped field outline with illustrative markings.',
    )
  if (p.heightSource === 'levels')
    return words(
      '地图记录 ' + p.levels + ' 层，模型高度按层数估算。',
      'Mapped as ' +
        p.levels +
        ' storeys. Height estimated from the storey count.',
    )
  if (p.heightSource === 'mapped')
    return words(
      '地图标注高度 ' + p.height + ' 米。',
      'Mapped height ' + p.height + ' m.',
    )
  if (p.heightSource === 'satellite')
    return words(
      '卫星模型估高约 ' + Math.round(p.height) + ' 米。',
      'Satellite height estimate of about ' + Math.round(p.height) + ' m.',
    )

  return words(
    '公开地图提供了轮廓，楼高待核实。',
    'Mapped footprint. Building height is unverified.',
  )
})

function receiveLocale(event) {
  const { type, locale } = event.data ?? {}

  if (
    event.origin === location.origin &&
    event.source === window.parent &&
    type === 'campus-locale' &&
    (locale === 'en' || locale === 'zh')
  )
    lang.value = locale
}

watch(
  lang,
  () => {
    document.documentElement.lang = zh.value ? 'zh-CN' : 'en'
    document.title = title.value
    figure.value?.setLocale(lang.value)
  },
  { immediate: true },
)

async function readGeometry(file) {
  const response = await fetch('/media/cqupt-campus/' + file + '.geojson', {
    signal: loading.signal,
  })

  if (!response.ok) throw new Error('Map unavailable')

  const data = await response.json()

  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features))
    throw new Error('Invalid map')

  return data
}

async function load() {
  status.value = 'loading'
  try {
    const [osm, atlas] = await Promise.all([
      readGeometry('campus'),
      readGeometry('atlas'),
    ])

    if (!osm.features.length && !atlas.features.length) {
      status.value = 'empty'

      return
    }

    const model = makeCampus(osm, terrain, atlas)
    const places = [...model.buildings, ...model.fields]

    if (!places.length) {
      status.value = 'empty'

      return
    }

    const seen = new Set()

    landmarks.value = places
      .filter((p) => {
        if (!p.name || seen.has(p.name)) return false

        seen.add(p.name)

        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'zh'))

    const actors = makeTraffic(model)

    configure({
      stage: canvas.value.parentElement,
      canvas: canvas.value,
      locale: lang.value,
      colors: palette(),
      textureCanvas: () => document.createElement('canvas'),
      present,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    })

    const { mountCampus } = await import('./view')

    if (loading.signal.aborted) return

    figure.value = mountCampus(
      canvas.value,
      land.value,
      model,
      canopy.trim().split('\n'),
      {
        language: () => lang.value,
        actors,
        onState: (value) => {
          state.value = value
        },
        onSelect: (place) => {
          active.value = place
        },
      },
    )
    status.value = 'ready'
  } catch (error) {
    if (!loading.signal.aborted) {
      console.error('Campus scene could not load', error)
      status.value = /webgl/i.test(error?.message ?? '') ? 'graphics' : 'failed'
    }
  }
}

onMounted(() => {
  try {
    const stored = localStorage.getItem('factory-yard-theme')

    if (stored === 'dark' || stored === 'light')
      document.documentElement.dataset.theme = stored
  } catch {
    /* Storage can be unavailable in embedded pages. */
  }

  bindPanel((command) => {
    if (command === 'pause') figure.value?.togglePause()
    if (command === 'time') figure.value?.skip()
    if (command === 'cardFollow') figure.value?.toggleFollow()
    if (command === 'palette') figure.value?.updateInk()
    if (command === 'cardClose') figure.value?.clearSelection()
  }, loading.signal)
  window.addEventListener('message', receiveLocale)
  void load()
})
onBeforeUnmount(() => {
  loading.abort()
  window.removeEventListener('message', receiveLocale)
  figure.value?.dispose()
})
</script>
<template>
  <main>
    <figure>
      <div class="cap">
        <h1 class="hi">
          {{ words('重庆邮电大学', 'CQUPT') }} ·
          <time>{{ state.clock }}</time><span v-if="state.night">
            · {{ words('夜间', 'night') }}</span
          ><span v-if="state.weather"> · {{ control(state.weather) }}</span>
        </h1>
        <nav class="sites" :aria-label="words('校园地标', 'Campus landmarks')">
          <button
            v-for="(p, i) in featured"
            :key="p.id"
            :disabled="!figure"
            type="button"
            :title="placeName(p, lang) + ' (' + '123456789PEVOSR'[i] + ')'"
            :aria-label="placeName(p, lang)"
            :aria-current="state.viewId === p.id"
            @click="figure.locate(p.id, false)">
            {{ siteLabel(p, lang) }}
          </button>
        </nav>
      </div>
      <div id="stage" class="stage">
        <canvas ref="land" aria-hidden="true" class="land" />
        <canvas
          id="view"
          ref="canvas"
          tabindex="0"
          role="img"
          :aria-label="
            words(
              '重邮校园轴测地图。方向键平移，加减号缩放，0 键总览，空格暂停，N 快进，方括号切换车辆，F 跟随，Esc 关闭详情，数字键定位地标。',
              'Isometric campus map. Arrow keys pan, plus and minus zoom, and 0 resets. Space pauses, N skips six hours, brackets cycle vehicles, F follows, Escape closes details and numeric keys select landmarks.',
            )
          " />
        <nav class="tools" :aria-label="words('地图视野', 'Map view')">
          <button
            type="button"
            :disabled="!figure"
            :aria-label="words('放大', 'Zoom in')"
            :title="control('Zoom in (+)')"
            @click="figure.zoomBy(1.4)">
            <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
          </button>
          <button
            type="button"
            :disabled="!figure"
            :aria-label="words('缩小', 'Zoom out')"
            :title="control('Zoom out (−)')"
            @click="figure.zoomBy(1 / 1.4)">
            <svg viewBox="0 0 16 16"><path d="M3 8h10" /></svg>
          </button>
          <button
            type="button"
            :disabled="!figure"
            :aria-label="words('总览', 'Reset')"
            :title="control('Reset view (0)')"
            @click="figure.home()">
            <svg viewBox="0 0 16 16">
              <path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5" />
            </svg>
          </button>
          <span class="gap"></span>
          <button
            id="pause"
            type="button"
            :disabled="!figure"
            :aria-pressed="state.paused"
            :aria-label="
              state.paused ? words('继续', 'Resume') : words('暂停', 'Pause')
            "
            :title="control(state.paused ? 'Resume (Space)' : 'Pause (Space)')">
            <svg viewBox="0 0 16 16">
              <path
                :d="
                  state.paused ? 'M5 3.5v9l7-4.5z' : 'M5.5 3.5v9M10.5 3.5v9'
                " />
            </svg>
          </button>
          <button
            id="theme"
            type="button"
            :aria-label="words('切换明暗主题', 'Switch theme')"
            :title="control('Light or dark (T)')">
            <svg viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="5" />
              <path d="M8 3a5 5 0 0 0 0 10z" fill="currentColor" />
            </svg>
          </button>
          <button
            id="time"
            type="button"
            :disabled="!figure"
            :aria-label="words('快进六小时', 'Skip six hours')"
            :title="control('Skip ahead 6 hours (N)')">
            <svg viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="5.5" />
              <path d="M8 4.8V8l2.2 1.6" />
            </svg>
          </button>
        </nav>
        <div class="tag hover" id="tagHover" hidden></div>
        <div class="tag" id="tagSel" hidden></div>
        <div class="tag stop" id="tagStop" hidden></div>
        <aside v-if="active" class="card selection" aria-live="polite">
          <div class="head">
            <span>{{
              active.mobile
                ? mobileKind(active.kind)
                : active.kind === 'sport'
                  ? words('运动场地', 'Sports ground')
                  : words('校园建筑', 'Campus building')
            }}</span><button
              id="cardClose"
              type="button"
              :aria-label="words('关闭详情', 'Close details')">
              ×
            </button>
          </div>
          <strong class="title">{{ placeName(active, lang) }}</strong>
          <template v-if="active.mobile">
            <span class="status">{{ actorState }}</span>
            <dl>
              <dt>{{ words('速度', 'Speed') }}</dt>
              <dd>{{ state.speed }} km/h</dd>
              <template v-if="state.visitorFloor">
                <dt>{{ words('所在楼层', 'Floor') }}</dt>
                <dd>{{ state.visitorFloor }}F</dd>
              </template>
              <template v-if="state.score != null">
                <dt>{{ words('本场得分', 'Points scored') }}</dt>
                <dd>{{ state.score }}</dd>
              </template>
              <template v-if="active.kind === 'runner' && state.lap != null"
                ><dt>{{ words('圈数', 'Lap') }}</dt>
                <dd>{{ state.lap }}</dd></template
              >
              <template v-if="state.venue"
                ><dt>{{ words('地点', 'Place') }}</dt>
                <dd>{{ placeName({ name: state.venue }, lang) }}</dd></template
              >
              <template v-if="state.riders != null"
                ><dt>{{ words('车上乘客', 'Passengers on board') }}</dt>
                <dd>{{ state.riders }}</dd></template
              >
            </dl>
            <div class="foot">
              <button
                v-if="state.carrier"
                type="button"
                @click="figure.locate(state.carrier)">
                {{
                  active.kind === 'ball'
                    ? words('查看持球者', 'Select ball carrier')
                    : words('查看校车', 'Select shuttle')
                }}
              </button>
              <button
                id="cardFollow"
                type="button"
                :aria-pressed="state.following"
                :title="words('跟随 (F)', 'Follow (F)')">
                {{
                  state.following
                    ? words('取消跟随', 'Stop following')
                    : words('跟随', 'Follow')
                }}
              </button>
            </div>
          </template>
          <template v-else>
            <span v-if="state.venueAction" class="status">{{
              activityNames[state.venueAction]?.[zh ? 0 : 1]
            }}</span>
            <p>{{ heightNote }}</p>
            <template v-if="state.venueAction">
              <dl v-if="state.levels > 1">
                <dt>{{ words('楼层', 'Floors') }}</dt>
                <dd>
                  {{
                    state.floorMode
                      ? state.floorMode + 'F'
                      : words('整栋', 'Whole building')
                  }}
                  · {{ state.levels }}F
                </dd>
              </dl>
              <div class="foot">
                <button
                  v-if="state.levels > 1"
                  type="button"
                  @click="
                    figure.showFloor((state.floorMode + 1) % (state.levels + 1))
                  ">
                  {{
                    state.floorMode === state.levels
                      ? words('整栋剖面', 'Whole building')
                      : words('查看 ', 'View ') + (state.floorMode + 1) + 'F'
                  }}
                </button>
                <button type="button" @click="figure.inspect()">
                  {{ words('查看内部', 'Look inside') }}
                </button>
              </div>
            </template>
          </template>
        </aside>
        <p class="note" role="status" v-if="status !== 'ready'">
          <template v-if="status === 'loading'">{{
            words('正在加载校园地图…', 'Loading campus map…')
          }}</template>
          <template v-else-if="status === 'empty'">{{
            words('暂无可展示的校园地物。', 'No mapped campus features.')
          }}</template>
          <template v-else
            >{{
              status === 'graphics'
                ? words(
                    '这幅地图需要 WebGL，请在浏览器中启用。',
                    'This map requires WebGL. Enable it in your browser.',
                  )
                : words('校园地图加载失败。', 'The campus map could not load.')
            }}
            <button type="button" @click="load">
              {{ words('重试', 'Retry') }}
            </button></template
          >
        </p>
      </div>
      <footer class="cap">
        <span class="fine">{{
          control('Drag to pan · scroll to zoom · click anything')
        }}</span>
        <span class="coarse">{{
          control('Drag to pan · pinch to zoom · tap anything')
        }}</span>
        <div class="credits">
          <details>
            <summary
              :aria-label="
                words('地图署名和模型资料', 'Map credits and sources')
              ">
              © OpenStreetMap
            </summary>
            <div class="sources">
              <h2>{{ words('模型资料', 'Model sources') }}</h2>
              <p>
                {{
                  words(
                    '校园轮廓和道路采用 2026 年 12 月 4 日下载的公开地图。建筑、林地与运动场按米制坐标绘制，外立面、树木和场地标线为示意。人物、班次、活动出入口、楼梯、室内陈设和校园活动为虚构模拟。',
                    'Footprints and roads use the map retrieved on 4 December 2026. Coordinates are in metres. Façades, trees and court markings are illustrative. People, services, entrances used by simulated visitors, stairs, room furnishings and daily activities are fictional.',
                  )
                }}
              </p>
              <p>
                {{
                  words(
                    '文峰图书馆已投入使用。学习资源中心核准的总建筑面积为 38,088 平方米，公开资料尚不足以核准新馆的占地轮廓。',
                    'Wenfeng Library has opened. The approved learning resources centre has 38,088 m² of gross floor area. Its footprint still needs verification.',
                  )
                }}
                <a
                  href="https://jjc.cqupt.edu.cn/info/1183/1962.htm"
                  target="_blank"
                  rel="noopener"
                  >{{ words('校方公告', 'University notice') }}</a
                >
                ·
                <a
                  href="https://fzggw.cq.gov.cn/zfxxgk/fdzdgknr/xzxk/xzxkjg/202006/t20200610_7559545.html"
                  target="_blank"
                  rel="noopener"
                  >{{ words('项目批复', 'Project approval') }}</a
                >
                ·
                <a
                  href="https://gis.cqupt.edu.cn/"
                  target="_blank"
                  rel="noopener"
                  >{{ words('校方可视化校园', 'Official campus map') }}</a
                >
              </p>
              <ul>
                <li>
                  <a
                    href="https://k.sina.cn/article_7054766337_p1a47f310100100wp87.html?from=edu"
                    target="_blank"
                    rel="noopener"
                    >{{
                      words(
                        '数字图书馆正面照片（第 4 张）',
                        'Digital Library façade (photo 4)',
                      )
                    }}</a
                  >
                  ·
                  {{
                    words(
                      '馆名墙、玻璃分格和雨棚比例按照片估算。',
                      'The sign wall, glazing and canopy proportions are estimated from the photograph.',
                    )
                  }}
                </li>
                <li>
                  <a
                    href="https://www.ichongqing.info/education/chongqing-university-of-posts-and-telecommunications/"
                    target="_blank"
                    rel="noopener"
                    >{{
                      words('雨红莲外观照片', 'Yuhonglian exterior photograph')
                    }}</a
                  >
                  · iChongqing
                </li>
                <li>
                  © OpenStreetMap contributors ·
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener"
                    >ODbL</a
                  >
                  ·
                  <a href="/media/cqupt-campus/campus.geojson" download
                    >GeoJSON</a
                  >
                </li>
                <li>
                  <a
                    href="https://doi.org/10.14459/2025mp1782307"
                    target="_blank"
                    rel="noopener"
                    >GlobalBuildingAtlas</a
                  >, Zhu et al. (2025) ·
                  <a
                    href="https://creativecommons.org/licenses/by-nc/4.0/"
                    target="_blank"
                    rel="noopener"
                    >CC BY-NC 4.0</a
                  >
                  ·
                  <a href="/media/cqupt-campus/atlas.geojson" download
                    >GeoJSON</a
                  >
                </li>
                <li>
                  <a
                    href="https://registry.opendata.aws/terrain-tiles/"
                    target="_blank"
                    rel="noopener"
                    >Mapzen Terrain Tiles</a
                  >
                  · USGS SRTM
                </li>
                <li>
                  <a
                    href="https://doi.org/10.5281/zenodo.7254221"
                    target="_blank"
                    rel="noopener"
                    >© ESA WorldCover project 2021</a
                  >
                  · Contains modified Copernicus Sentinel data (2021) processed
                  by ESA WorldCover consortium ·
                  <a
                    href="https://creativecommons.org/licenses/by/4.0/"
                    target="_blank"
                    rel="noopener"
                    >CC BY 4.0</a
                  >
                </li>
              </ul>
            </div>
          </details>
        </div>
        <span class="hi readout"
          >{{ state.paused ? words('已暂停 · ', 'paused · ') : ''
          }}{{
            active
              ? [placeName(active, lang), actorState]
                  .filter(Boolean)
                  .join(' · ')
              : words('未选中物件', 'nothing selected')
          }}</span
        >
      </footer>
    </figure>
  </main>
</template>
