<script setup lang="ts">
// A contrast ratio as a bare number, which contrast.ts measures, after what it's the ratio of. It's
// quiet when it passes and loud when it fails, and the same tip as a ContrastBadge's says what it means.
// A PaletteCheck, written out: Vue can't read the props of a type that it would have to find in a
// package that ships as source.
defineProps<{
  fg: string;
  bg: string;
  level: string;
  min: number;
  /** What it's the ratio of, before the number. */
  what: string;
}>();
</script>

<template>
  <span class="sg-ratio-what">{{ what }}</span>
  <button
    type="button"
    class="sg-ratio"
    data-contrast
    data-short
    :data-fg="fg"
    :data-bg="bg"
    :data-level="level"
    :data-min="min"
  >
    –
  </button>
  <span class="sg-tip" role="tooltip" popover="manual"></span>
</template>
