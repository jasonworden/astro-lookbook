<script setup lang="ts">
// What a color is drawn as in a Swatch: letters, big letters for big text, an icon's shapes, or a line.
import type { PaletteLevel } from './core/palette';

defineProps<{ level?: PaletteLevel | undefined }>();
</script>

<template>
  <svg v-if="level === 'Graphics'" class="sg-swatch-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6.5" cy="6.5" r="4.5" />
    <rect x="14" y="2" width="8" height="8" rx="1.5" />
    <path d="M12 13.5 21 22H3z" />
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
