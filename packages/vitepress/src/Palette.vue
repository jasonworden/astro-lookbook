<script setup lang="ts">
// A site's colors as a table: a row for each color, with its name and token once and its light and dark
// values side by side. Each value is the color at work, with the contrast it was measured at.
//
//   <Story title="Colors" plain>
//     <Palette :groups="[{ title: 'Brand', colors: [{ name: 'Pink', token: '--pink', on: '--white' }] }]" />
//   </Story>
//
// It draws both themes itself, so it goes in a `plain` Story.
import { computed } from 'vue';
import { groupsOn, type PaletteGroup } from './core/palette';
import type { Theme } from './core/themes';
import { restartOnChange, usePage } from './page';
import Swatch from './Swatch.vue';

const props = withDefaults(
  defineProps<{
    groups: PaletteGroup[];
    /** The table's name, for a screen reader. */
    label?: string | undefined;
    /** The token of what every color here is drawn on, when that isn't the page. */
    ground?: string | undefined;
  }>(),
  { label: 'Colors', ground: undefined },
);

const THEMES: Theme[] = ['light', 'dark'];

const page = usePage('A Palette');
const groups = computed(() => groupsOn(props.groups, props.ground));
restartOnChange(() => JSON.stringify([props.groups, props.label, props.ground]), page);

// The class goes after the kit's own, whose styles look for one at the start.
const attributes = (theme: Theme) => ({ ...page.themes()[theme], class: undefined });
</script>

<template>
  <p class="sg-palette-intro">
    Every color is measured against the WCAG contrast that its job needs, in light and in dark.
    Hover over a number, or select it, for what it was measured against.
  </p>
  <div class="sg-palette" role="table" :aria-label="label">
    <div class="sg-palette-row" role="row">
      <span role="columnheader"><span class="sg-sr">Color</span></span>
      <span
        v-for="theme in THEMES"
        :key="theme"
        class="sg-panel sg-palette-cell sg-palette-label sg-theme"
        :class="page.themes()[theme].class"
        role="columnheader"
        :data-sg-panel="theme"
        v-bind="attributes(theme)"
      >
        {{ theme }}
      </span>
    </div>
    <template v-for="(group, index) in groups" :key="index">
      <div v-if="group.title" class="sg-palette-row" role="row">
        <span class="sg-palette-title" role="rowheader">{{ group.title }}</span>
        <span
          v-for="theme in THEMES"
          :key="theme"
          class="sg-panel sg-palette-cell sg-theme"
          :class="page.themes()[theme].class"
          role="cell"
          :data-sg-panel="theme"
          v-bind="attributes(theme)"
        ></span>
      </div>
      <div
        v-for="color in group.colors"
        :key="color.token + color.name"
        class="sg-palette-row"
        role="row"
      >
        <div class="sg-palette-head" role="rowheader">
          <span class="sg-palette-name">{{ color.name }}</span>
          <code class="sg-palette-token">{{ color.token }}</code>
          <span v-if="color.use" class="sg-palette-use">{{ color.use }}</span>
        </div>
        <div
          v-for="theme in THEMES"
          :key="theme"
          class="sg-panel sg-palette-cell sg-theme"
          :class="page.themes()[theme].class"
          role="cell"
          :data-sg-panel="theme"
          v-bind="attributes(theme)"
        >
          <div class="sg-palette-swatch">
            <Swatch :color="color" />
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
