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
      d="M3 14Q3 7 9.87 8.36L29.23 12.19Q30.8 12.5 30.8 14.1L30.8 49.9Q30.8 51.5 29.23 51.81L9.87 55.64Q3 57 3 50ZM7.4 14.35Q7.4 11.75 9.92 12.39L25.82 16.4Q26.4 16.55 26.4 17.15L26.4 46.85Q26.4 47.45 25.82 47.6L9.92 51.61Q7.4 52.25 7.4 49.65ZM61 14Q61 7 54.13 8.36L34.77 12.19Q33.2 12.5 33.2 14.1L33.2 49.9Q33.2 51.5 34.77 51.81L54.13 55.64Q61 57 61 50ZM38.1 31a8.6 8.6 0 1 0 17.2 0a8.6 8.6 0 1 0 -17.2 0M44.9 29.1a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0"
    />
    <path d="M13.5 30.2a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" />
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
