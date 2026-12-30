<script setup lang="ts">
// What a color is drawn as in a Swatch: letters, big letters for big text, an icon, or a line. The icon is the kit's
// own mark, from logo/mark-mono.svg.
import type { PaletteLevel } from './core/palette';

defineProps<{ level?: PaletteLevel | undefined }>();
</script>

<template>
  <svg v-if="level === 'Graphics'" class="sg-swatch-glyph" viewBox="2 2 60 60" aria-hidden="true">
    <path
      fill-rule="evenodd"
      d="M3 16.4Q3 13.8 5.4 12.8C10 10.88 12.8 9.4 16.9 9.4C21 9.4 23.8 10.88 28.4 12.8Q30.8 13.8 30.8 16.4L30.8 51Q30.8 52.7 29.2 53L9.87 55.64Q3 56.6 3 50ZM6.5 31.6a10.4 10.4 0 1 0 20.8 0a10.4 10.4 0 1 0 -20.8 0M13.3 29.8a6.1 6.1 0 1 0 12.2 0a6.1 6.1 0 1 0 -12.2 0M61 12.8Q61 10.2 58.6 9.2C54 7.28 51.2 5.8 47.1 5.8C43 5.8 40.2 7.28 35.6 9.2Q33.2 10.2 33.2 12.8L33.2 51Q33.2 52.7 34.8 53L54.13 55.64Q61 56.6 61 50ZM36.7 29.2a10.4 10.4 0 1 0 20.8 0a10.4 10.4 0 1 0 -20.8 0M43.5 27.4a6.1 6.1 0 1 0 12.2 0a6.1 6.1 0 1 0 -12.2 0"
    />
  </svg>
  <span v-else-if="level === 'Decorative'" class="sg-swatch-rule" aria-hidden="true"></span>
  <span
    v-else
    class="sg-swatch-aa"
    :data-big="level === 'AA large' ? '' : undefined"
    aria-hidden="true"
    >Aa</span
  >
</template>
