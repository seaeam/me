<script setup lang="ts">
import { ref, useId } from 'vue'
import peak from './peak.webp'
import village from './village.webp'

const downhill = ref(true)
const departing = ref(true)
const peakLoaded = ref(false)
const villageLoaded = ref(false)
const snow = useId()
const sprite = useId()

function reverse() {
  departing.value = false
  downhill.value = !downhill.value
}

const flakes = Array.from({ length: 18 }, (_, i) => {
  const duration = 3.2 + ((i * 7) % 13) * 0.16

  return {
    x: 99 + ((i * 47) % 134),
    size: 1.1 + (i % 3) * 0.4,
    style: {
      '--fall': duration + 's',
      '--start': 1.95 + duration * ((i * 0.618) % 1) + 's',
      '--sway': 1.3 + (i % 5) * 0.33 + 's',
    },
  }
})
</script>

<template>
  <button
    v-show="peakLoaded && villageLoaded"
    class="santa-hat"
    type="button"
    :aria-label="downhill ? '乘缆车回到帽顶' : '乘缆车去字母 m'"
    @click="reverse">
    <svg
      viewBox="0 0 256 116"
      aria-hidden="true"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round">
      <defs>
        <image
          :id="sprite"
          :href="village"
          width="352"
          height="176"
          @load="villageLoaded = true" />
        <linearGradient :id="snow" x1="0" x2="0" y1="0" y2="1">
          <stop stop-color="#fff" />
          <stop offset=".46" stop-color="#f8fcff" />
          <stop offset=".8" stop-color="#d5e7f5" />
          <stop offset="1" stop-color="#a7bdd3" />
        </linearGradient>
      </defs>
      <g stroke="currentColor">
        <path
          class="cable"
          pathLength="1"
          d="M73 21L217 57"
          stroke-width="1.7" />
        <g class="tower">
          <path
            d="M209 104L216 57L222 104M212 79H219M209 55L224 59"
            stroke-width="2.6" />
          <circle cx="216" cy="57" r="3" fill="var(--paper)" stroke-width="2" />
        </g>
      </g>
      <svg x="131" y="76" width="34" height="33" viewBox="186 16 158 152">
        <g class="fir tall">
          <use :href="`#${sprite}`" />
        </g>
        <g class="fir short">
          <use :href="`#${sprite}`" />
        </g>
      </svg>
      <g
        class="drifts"
        :fill="`url(#${snow})`"
        stroke="#9db9cd"
        stroke-opacity=".62"
        stroke-width=".95">
        <path
          d="M92 108Q94 103 99 103Q104 97 113 101Q119 101 121 107
          Q122 111 118 110Q115 107 111 108Q106 106 102 110
          Q100 115 98 111Q97 109 95 111Q91 112 92 108Z" />
        <path
          d="M133 107Q134 102 140 102Q144 99 149 101Q156 98 161 103
          Q168 105 165 110Q163 112 159 109Q154 106 150 109
          Q146 106 139 110Q132 113 133 107Z" />
        <path
          d="M177 107Q178 102 184 103Q191 98 197 102Q204 106 209 101
          Q213 97 220 100Q228 100 229 108Q228 112 223 109
          Q218 106 212 109Q208 109 205 114Q202 117 200 111
          Q196 108 192 109Q188 106 182 110Q176 112 177 107Z" />
      </g>
      <g class="carrier" :class="{ downhill, departing }">
        <g class="gondola">
          <path
            d="M0 0L-4 8L1 13M-5 -1.25L5 1.25"
            stroke="currentColor"
            stroke-width="3" />
          <svg x="-17" y="8" width="34" height="28" viewBox="6 31 158 130">
            <use :href="`#${sprite}`" />
          </svg>
        </g>
      </g>
      <g class="peak">
        <image
          :href="peak"
          width="124"
          height="116"
          @load="peakLoaded = true" />
        <g class="smoke" fill="#fff2e2">
          <circle cx="83.5" cy="48" r="2" />
          <circle cx="83.5" cy="48" r="2.4" />
        </g>
        <path
          class="windows"
          fill="#ffe994"
          d="M69 66.5H74V72.5H69ZM79.2 66.5H84V72.5H79.2Z" />
      </g>
      <g class="snowfall">
        <g v-for="flake in flakes" :key="flake.x" :style="flake.style">
          <circle :cx="flake.x" :r="flake.size" />
        </g>
      </g>
    </svg>
  </button>
</template>

<style scoped>
.santa-hat {
  /* 36px 字号下每个 SVG 单位占半个像素，帽檐和山脚落在小写字母上沿。 */
  position: absolute;
  top: -1.08333em;
  left: -0.66667em;
  width: 3.55556em;
  color: var(--prose);
  user-select: none;
  touch-action: manipulation;
}
.santa-hat:focus-visible {
  border-radius: 0.25em;
  outline-offset: 1px;
}
.santa-hat > svg {
  display: block;
  width: 100%;
  pointer-events: none;
}
/* 在原图上裁开枝叶，外层负责生长，避免 WebKit 缩放时裁切边界漂移。 */
.fir,
.fir use {
  transform-box: fill-box;
}
.tall use {
  clip-path: polygon(
    186px 16px,
    280px 16px,
    274px 69px,
    271px 85px,
    274px 103px,
    262px 128px,
    265px 168px,
    186px 168px
  );
}
.short use {
  clip-path: polygon(
    278px 16px,
    344px 16px,
    344px 168px,
    263px 168px,
    260px 128px,
    272px 103px,
    269px 85px,
    272px 69px
  );
}
.carrier {
  /* 吊点始终沿同一条索道移动，车厢绕吊点单独摆动。 */
  transform: translate(111px, 30.5px);
}
.downhill {
  transform: translate(185px, 49px);
}
.snowfall > g {
  opacity: 0;
  fill: light-dark(#92aabd, #f5faff);
}
.smoke circle {
  opacity: 0;
}
.windows {
  opacity: 0.25;
  filter: blur(0.85px);
}
@media (prefers-reduced-motion: no-preference) {
  /* 帽顶几乎贴着正文上沿。保留横向裁切，给帽子留出下落空间。 */
  :global(#main:has(> .home-page .santa-hat)) {
    overflow-x: clip;
  }
  .santa-hat > svg {
    overflow: visible;
  }
  .peak {
    /* 接触后以 s 上的帽檐为支点，帽身受压再恢复。 */
    transform-origin: 62px 104px;
    animation: hat-enter 840ms ease-in-out backwards;
    animation-delay: 80ms;
  }
  @keyframes hat-enter {
    from {
      opacity: 0;
      transform: translate(6px, -68px) rotate(9deg);
      animation-timing-function: cubic-bezier(0.36, 0, 0.74, 0.5);
    }
    24% {
      opacity: 1;
    }
    58% {
      transform: translate(0, 0) rotate(1.5deg);
      animation-timing-function: ease-out;
    }
    70% {
      transform: translateY(2px) rotate(-1.5deg) scale(1.03, 0.92);
    }
    86% {
      transform: rotate(0.5deg) scale(1, 1.012);
    }
  }
  .drifts path {
    transform-box: fill-box;
    transform-origin: 50% 70%;
    animation: accumulate 480ms ease-out backwards;
    animation-delay: 570ms;
  }
  .drifts path:nth-child(2) {
    animation-delay: 700ms;
  }
  .drifts path:nth-child(3) {
    animation-delay: 830ms;
  }
  @keyframes accumulate {
    from {
      opacity: 0;
      transform: scale(0.25, 0);
    }
  }
  .fir {
    animation: sprout 520ms cubic-bezier(0.22, 0.75, 0.3, 1) backwards;
  }
  .tall {
    transform-origin: 240px 144px;
    animation-delay: 940ms;
  }
  .short {
    transform-origin: 298px 144px;
    animation-delay: 1090ms;
  }
  @keyframes sprout {
    from {
      opacity: 0;
      transform: translateY(18px) scale(0.78, 0.45);
    }
  }
  .tower {
    transform-origin: 216px 104px;
    animation: raise-tower 420ms ease-out backwards;
    animation-delay: 1220ms;
  }
  @keyframes raise-tower {
    from {
      opacity: 0;
      transform: scaleY(0);
    }
  }
  .cable {
    stroke-dasharray: 1;
    animation: draw-cable 450ms ease-in-out backwards;
    animation-delay: 1400ms;
  }
  @keyframes draw-cable {
    from {
      stroke-dashoffset: 1;
    }
  }
  .smoke circle {
    animation: smoke 2.8s linear 1010ms infinite;
  }
  .smoke circle + circle {
    animation-delay: 2410ms;
  }
  .windows {
    animation: firelight 1.9s ease-in-out 850ms infinite alternate backwards;
  }
  @keyframes smoke {
    0% {
      transform: translateY(1px);
    }
    28% {
      opacity: 0.78;
      transform: translate(-4px, -6px);
    }
    66% {
      opacity: 0.36;
      transform: translate(-1px, -12px);
    }
    100% {
      transform: translate(-8px, -19px);
    }
  }
  @keyframes firelight {
    from {
      opacity: 0.05;
    }
    to {
      opacity: 0.67;
    }
  }
  /* 横向随风折返，纵向始终匀速。每片雪在不可见时回到上方。 */
  .snowfall > g {
    animation: fall var(--fall) linear var(--start) infinite;
  }
  .snowfall circle {
    animation: drift var(--sway) ease-in-out var(--start) infinite alternate;
  }
  @keyframes fall {
    from {
      transform: translateY(2px);
    }
    18%,
    82% {
      opacity: 0.72;
    }
    to {
      transform: translateY(105px);
    }
  }
  @keyframes drift {
    from {
      transform: translateX(-6px);
    }
    to {
      transform: translateX(6px);
    }
  }
  .carrier {
    animation: reveal-car 320ms ease-out backwards;
    animation-delay: 1850ms;
    transition: transform 3s cubic-bezier(0.35, 0.04, 0.32, 1);
  }
  .departing {
    /* 只有首班车要等索道架好，点按换向应立即响应。 */
    transition-delay: 1850ms;
  }
  @keyframes reveal-car {
    from {
      opacity: 0;
    }
  }
  @starting-style {
    .downhill {
      transform: translate(80px, 22.75px);
    }
  }
  .gondola {
    animation: sway 2.8s ease-in-out 2.1s infinite alternate;
  }
  @keyframes sway {
    from {
      transform: rotate(-4deg);
    }
    to {
      transform: rotate(4deg);
    }
  }
}
</style>
