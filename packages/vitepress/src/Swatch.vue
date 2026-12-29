<script setup lang="ts">
// One color in one theme, in a ColorTable: its value, then the color as a block joined to the color as
// it's drawn, and under each of the two what was measured there. A fill's block has the text that goes
// on it. A color that's drawn, as text, an icon or a line, is that on the page, beside a bare block of it.
import { computed } from 'vue';
import { captionsOf, checksOf, swatchStyle, type PaletteColor } from './core/palette';
import Ratio from './Ratio.vue';
import SwatchMark from './SwatchMark.vue';

const props = defineProps<{ color: PaletteColor }>();

const checks = computed(() => checksOf(props.color));
const captions = computed(() => captionsOf(props.color));
const isText = computed(() => props.color.as === 'text');
const style = computed(() => swatchStyle(props.color));
</script>

<template>
  <div class="sg-swatch-box" :style="style">
    <span class="sg-swatch-hex" :data-hex-text="color.token" hidden></span>
    <div class="sg-swatch-group">
      <div v-if="isText" class="sg-swatch sg-swatch-chip"></div>
      <div v-else class="sg-swatch"><SwatchMark v-if="color.on" /></div>
      <div
        v-if="checks.own || isText"
        class="sg-swatch"
        data-as="text"
        :data-ground="color.ground ? '' : undefined"
      >
        <SwatchMark :level="color.level" />
      </div>
    </div>
    <div v-if="captions.length > 0" class="sg-swatch-checks">
      <div v-for="(check, index) in captions" :key="index" class="sg-swatch-check">
        <Ratio v-if="check" v-bind="check" />
      </div>
    </div>
  </div>
</template>
