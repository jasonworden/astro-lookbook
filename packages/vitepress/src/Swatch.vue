<script setup lang="ts">
// One color in one theme, in a Palette: the color as a block, joined to the color as it's drawn, and
// then its value. Each number sits on what it measures. A fill's block has the text that goes on it. A
// color that's drawn, as text, an icon or a line, is that on the page, beside a bare block of it.
import { computed } from 'vue';
import { checksOf, swatchStyle, type PaletteColor } from './core/palette';
import Ratio from './Ratio.vue';
import SwatchMark from './SwatchMark.vue';

const props = defineProps<{ color: PaletteColor }>();

const checks = computed(() => checksOf(props.color));
const isText = computed(() => props.color.as === 'text');
const style = computed(() => swatchStyle(props.color));
</script>

<template>
  <div class="sg-swatch-group" :style="style">
    <div v-if="isText" class="sg-swatch sg-swatch-chip"></div>
    <div v-else class="sg-swatch">
      <SwatchMark v-if="color.on" />
      <Ratio v-if="checks.onIt" v-bind="checks.onIt" />
    </div>
    <div
      v-if="checks.own || isText"
      class="sg-swatch"
      data-as="text"
      :data-ground="color.ground ? '' : undefined"
    >
      <SwatchMark :level="color.level" />
      <Ratio v-if="checks.own" v-bind="checks.own" />
    </div>
  </div>
  <span class="sg-swatch-hex" :data-hex-text="color.token" hidden></span>
</template>
