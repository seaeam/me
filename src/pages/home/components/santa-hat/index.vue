<script setup lang="ts">
import { ref, useId } from 'vue'
import peak from './peak.webp'
import village from './village.webp'

const downhill = ref(true)
const snow = useId()

const flakes = Array.from({ length: 18 }, (_, i) => {
  const duration = 3.2 + ((i * 7) % 13) * 0.16

  return {
    x: 99 + ((i * 47) % 134),
    size: 1.1 + (i % 3) * 0.4,
    style: {
      '--fall': duration + 's',
      '--start': -duration * ((i * 0.618) % 1) + 's',
      '--sway': 1.3 + (i % 5) * 0.33 + 's',
    },
  }
})
</script>

<template>
  <button
    class="santa-hat"
    type="button"
    :aria-label="downhill ? '乘缆车回到帽顶' : '乘缆车去字母 m'"
    @click="downhill = !downhill">
    <svg
      viewBox="0 0 256 116"
      aria-hidden="true"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round">
      <defs>
        <linearGradient :id="snow" x1="0" x2="0" y1="0" y2="1">
          <stop stop-color="#fff" />
          <stop offset=".46" stop-color="#f8fcff" />
          <stop offset=".8" stop-color="#d5e7f5" />
          <stop offset="1" stop-color="#a7bdd3" />
        </linearGradient>
      </defs>
      <g stroke="currentColor">
        <path d="M73 21L217 57" stroke-width="1.7" />
        <path
          d="M209 104L216 57L222 104M212 79H219M209 55L224 59"
          stroke-width="2.6" />
        <circle cx="216" cy="57" r="3" fill="var(--paper)" stroke-width="2" />
      </g>
      <svg x="131" y="76" width="34" height="33" viewBox="186 16 158 152">
        <image :href="village" width="352" height="176" />
      </svg>
      <g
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
      <g class="carrier" :class="{ downhill }">
        <g class="gondola">
          <path
            d="M0 0L-4 8L1 13M-5 -1.25L5 1.25"
            stroke="currentColor"
            stroke-width="3" />
          <svg x="-17" y="8" width="34" height="28" viewBox="6 31 158 130">
            <image :href="village" width="352" height="176" />
          </svg>
        </g>
      </g>
      <image :href="peak" width="124" height="116" />
      <g class="smoke" fill="#fff2e2">
        <circle cx="83.5" cy="48" r="2" />
        <circle cx="83.5" cy="48" r="2.4" style="animation-delay: -1.4s" />
      </g>
      <path
        class="windows"
        fill="#ffe994"
        d="M69 66.5H74V72.5H69ZM79.2 66.5H84V72.5H79.2Z" />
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
  .smoke circle {
    animation: smoke 2.8s linear infinite;
  }
  .windows {
    animation: firelight 1.9s ease-in-out infinite alternate;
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
    transition: transform 3s cubic-bezier(0.35, 0.04, 0.32, 1);
  }
  @starting-style {
    .downhill {
      transform: translate(80px, 22.75px);
    }
  }
  .gondola {
    animation: sway 2.8s ease-in-out infinite alternate;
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
