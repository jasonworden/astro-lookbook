<script setup lang="ts">
// One color in one theme, in a Palette: a sample for each check, so each number sits on what it
// measures, and then the color's value. A fill is a block of the color, with the text that goes on it.
// A color that's drawn, as text, an icon or a line, is that on the page.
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
  <div v-if="!isText" class="sg-swatch" :style="style">
    <SwatchMark v-if="color.on" />
    <Ratio v-if="checks.onIt" v-bind="checks.onIt" />
  </div>
  <div
    v-if="checks.own || isText"
    class="sg-swatch"
    data-as="text"
    :data-ground="color.ground ? '' : undefined"
    :style="style"
  >
    <SwatchMark :level="color.level" />
    <Ratio v-if="checks.own" v-bind="checks.own" />
  </div>
  <span class="sg-swatch-hex" :data-hex-text="color.token" hidden></span>
</template>
