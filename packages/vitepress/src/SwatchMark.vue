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
      d="M3 16C3 12.4 5 11.5 8 11.2C14 10.6 17 7.4 22.5 7.4C27 7.4 29.5 9.2 30.3 11.2Q30.8 12.3 30.8 13.6L30.8 51Q30.8 52.7 29.2 53L9.87 55.64Q3 56.6 3 50ZM8.7 31a8.6 8.6 0 1 0 17.2 0a8.6 8.6 0 1 0 -17.2 0M15.5 29.1a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0M61 16C61 12.4 59 11.5 56 11.2C50 10.6 47 7.4 41.5 7.4C37 7.4 34.5 9.2 33.7 11.2Q33.2 12.3 33.2 13.6L33.2 51Q33.2 52.7 34.8 53L54.13 55.64Q61 56.6 61 50ZM38.1 31a8.6 8.6 0 1 0 17.2 0a8.6 8.6 0 1 0 -17.2 0M44.9 29.1a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0"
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
