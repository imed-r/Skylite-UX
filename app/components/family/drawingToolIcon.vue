<script setup lang="ts">
import type { DrawingTool } from "~/types/family";

defineProps<{ tool: DrawingTool; color: string }>();
</script>

<template>
  <!-- Every tool points down and its tip shows the chosen color. -->
  <svg viewBox="0 0 48 72" aria-hidden="true">
    <g v-if="tool === 'pen'">
      <path d="M17 4h14v42H17z" fill="#34506b" />
      <path d="M17 4h5v42h-5z" fill="#4c6f91" />
      <path d="M31 8h4v20h-4z" fill="#c9d3dd" />
      <path d="M17 46h14l-5 15h-4z" fill="#c9d3dd" />
      <path d="M21.500 59h5L24 70z" :fill="color" />
    </g>
    <g v-else-if="tool === 'brush'">
      <path d="M20 2h8l2 34H18z" fill="#d99a4e" />
      <path d="M20 2h3l-1 34h-4z" fill="#efb870" />
      <path d="M16 34h16v12H16z" fill="#aab4bf" />
      <path d="M16 38h16v2H16z" fill="#7f8b98" />
      <path d="M15 46h18c3 8-3 13-9 24-6-11-12-16-9-24z" :fill="color" />
    </g>
    <g v-else-if="tool === 'marker'">
      <path d="M12 4h24v38H12z" :fill="color" />
      <path
        d="M12 4h7v38h-7z"
        fill="#ffffff"
        opacity="0.28"
      />
      <path
        d="M12 16h24v12H12z"
        fill="#ffffff"
        opacity="0.85"
      />
      <path d="M12 42h24l-5 12H17z" fill="#3c4650" />
      <path d="M18 54h12v8l-6 7-6-7z" :fill="color" />
    </g>
    <g v-else-if="tool === 'highlighter'">
      <path
        d="M10 4h28v36H10z"
        fill="#ffffff"
        stroke="#8b95a1"
        stroke-width="2"
      />
      <path
        d="M10 12h28v20H10z"
        :fill="color"
        opacity="0.55"
      />
      <path d="M10 40h28l-6 12H16z" fill="#8b95a1" />
      <path
        d="M16 52h16v8l-16 9z"
        :fill="color"
        opacity="0.7"
      />
    </g>
    <g v-else>
      <rect
        x="9"
        y="6"
        width="30"
        height="34"
        rx="4"
        fill="#3f7fc4"
      />
      <path
        d="M9 14h30v5H9z"
        fill="#ffffff"
        opacity="0.8"
      />
      <path d="M9 38h30v20a8 8 0 0 1-8 8H17a8 8 0 0 1-8-8z" fill="#f29bb2" />
    </g>
  </svg>
</template>
