<script setup lang="ts">
import { ref, useId } from 'vue'
import peak from './peak.webp'
import village from './village.webp'

const downhill = ref(true)
const fleece = useId()

const flakes = Array.from({ length: 24 }, (_, i) => ({
  x: 104 + ((i * 47) % 132),
  size: 1 + (i % 3) * 0.6,
  delay: (i * 0.37) % 1.8,
}))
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
        <!-- 字母上的积雪沿用帽檐的绒面。 -->
        <pattern
          :id="fleece"
          width="1"
          height="1"
          viewBox="50 87 36 12"
          preserveAspectRatio="none">
          <image :href="peak" width="124" height="116" />
        </pattern>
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
      <g :fill="`url(#${fleece})`" transform="translate(0 1.5)">
        <path
          d="M92 107Q95 101 101 100Q110 96 118 103Q120 106 116 106
          Q109 104 104 107L101 111Q100 106 96 109Q91 112 92 107Z" />
        <path
          d="M181 105Q187 98 197 102Q203 104 210 99Q220 96 226 104
          Q228 109 224 108Q216 103 210 108Q205 109 204 113L201 109
          Q190 104 184 108Q179 110 181 105Z" />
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
      <g :key="Number(downhill)" class="snowfall">
        <circle
          v-for="flake in flakes"
          :key="flake.x"
          :cx="flake.x"
          :r="flake.size"
          :style="{ animationDelay: flake.delay + 's' }" />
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
.snowfall circle {
  opacity: 0;
  fill: light-dark(#92a6b3, #f5faff);
}
.smoke circle {
  opacity: 0;
}
.windows {
  opacity: 0.25;
  filter: blur(0.85px);
}
@media (prefers-reduced-motion: no-preference) {
  .santa-hat:active svg {
    transform: translateY(1px);
  }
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
  .snowfall circle {
    animation: flurry 2.15s ease-in-out backwards;
  }
  @keyframes flurry {
    from {
      transform: translate(-32px, 8px);
    }
    30% {
      opacity: 0.7;
      transform: translate(-2px, 39px);
    }
    79% {
      opacity: 0.75;
      transform: translate(-9px, 82px);
    }
    to {
      opacity: 0;
      transform: translate(0, 102px);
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
