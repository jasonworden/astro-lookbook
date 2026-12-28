<script setup lang="ts">
// A contrast ratio measured in the browser by contrast.ts, with a tip beside it saying what it means.
import { restartOnChange } from './page';

const props = withDefaults(
  defineProps<{
    /** The text color's token. */
    fg: string;
    /** The background's token, or the panel's own background. */
    bg?: string | undefined;
    /** The WCAG ratio the pair needs. */
    min?: number | undefined;
    /** What the pair is used for: "AA" (any text), "AA large", "Graphics" or
     * "Decorative", which has no minimum. */
    level?: string | undefined;
  }>(),
  { bg: 'panel', min: 4.5, level: 'AA' },
);

restartOnChange(() => [props.fg, props.bg, props.min, props.level].join());
</script>

<template>
  <button
    type="button"
    class="sg-badge"
    data-contrast
    :data-fg="fg"
    :data-bg="bg"
    :data-level="level"
    :data-min="min"
  >
    –
  </button>
  <span class="sg-tip" role="tooltip" popover="manual"></span>
</template>
