<script setup lang="ts">
// A site's colors, measured: a row for each color, with its name and token once and its light and dark
// values side by side. Each value is the color at work, with the contrast it was measured at. A Palette
// shows the same groups at a glance.
//
//   <Story title="Color tokens" plain>
//     <ColorTable :groups="[{ title: 'Brand', colors: [{ name: 'Pink', token: '--pink', on: '--white' }] }]" />
//   </Story>
//
// It draws the site's themes itself, so it goes in a `plain` Story.
import { computed } from 'vue';
import { blockStyle, columnsOf, groupsOn, introOf, type PaletteGroup } from './core/palette';
import type { PageTheme, Theme } from './core/themes';
import { restartOnChange, usePage } from './page';
import Swatch from './Swatch.vue';

const props = withDefaults(
  defineProps<{
    groups: PaletteGroup[];
    /** The table's name, for a screen reader. */
    label?: string | undefined;
    /** The token of what every color here is drawn on, when that isn't the page. */
    ground?: string | undefined;
    /** For colors that are the same in both themes: the theme to draw them in, in one column. */
    theme?: Theme | undefined;
  }>(),
  { label: 'Color tokens', ground: undefined, theme: undefined },
);

const page = usePage('A ColorTable');
const groups = computed(() => groupsOn(props.groups, props.ground));
const columns = computed(() => columnsOf(page.themes(), props.theme));
const intro = computed(() => introOf(groups.value, page.themes(), props.theme));
restartOnChange(() => JSON.stringify([props.groups, props.label, props.ground, props.theme]), page);

// The class goes after the kit's own, whose styles look for one at the start.
const withoutClass = (attributes: PageTheme['attributes']) => ({ ...attributes, class: undefined });
</script>

<template>
  <p v-if="intro" class="sg-palette-intro">{{ intro }}</p>
  <div class="sg-palette-box">
    <div
      class="sg-palette"
      role="table"
      :aria-label="label"
      :data-one="columns.length === 1 ? '' : undefined"
    >
      <div class="sg-palette-row" role="row">
        <span role="columnheader"><span class="sg-sr">Color</span></span>
        <span
          v-for="column in columns"
          :key="column.theme"
          class="sg-panel sg-palette-cell sg-palette-label sg-theme"
          :class="column.attributes.class"
          role="columnheader"
          :data-sg-panel="column.theme"
          v-bind="withoutClass(column.attributes)"
        >
          {{ column.heading }}
        </span>
      </div>
      <template v-for="(group, index) in groups" :key="index">
        <div v-if="group.title" class="sg-palette-row" role="row">
          <span class="sg-palette-title" role="rowheader">{{ group.title }}</span>
          <span
            v-for="column in columns"
            :key="column.theme"
            class="sg-panel sg-palette-cell sg-theme"
            :class="column.attributes.class"
            role="cell"
            :data-sg-panel="column.theme"
            v-bind="withoutClass(column.attributes)"
          >
            <span class="sg-palette-theme" aria-hidden="true">{{ column.theme }}</span>
            <span class="sg-palette-set" aria-hidden="true">
              <i
                v-for="color in group.colors"
                :key="color.token + color.name"
                :style="blockStyle(color.token)"
              ></i>
            </span>
          </span>
        </div>
        <div
          v-for="color in group.colors"
          :key="color.token + color.name"
          class="sg-palette-row"
          role="row"
        >
          <div class="sg-palette-head" role="rowheader">
            <span class="sg-palette-name">{{ color.name }}</span>
            <span v-if="color.use" class="sg-palette-use">{{ color.use }}</span>
            <code class="sg-palette-token">{{ color.token }}</code>
          </div>
          <div
            v-for="column in columns"
            :key="column.theme"
            class="sg-panel sg-palette-cell sg-theme"
            :class="column.attributes.class"
            role="cell"
            :data-sg-panel="column.theme"
            v-bind="withoutClass(column.attributes)"
          >
            <span class="sg-palette-theme" aria-hidden="true">{{ column.theme }}</span>
            <Swatch :color="color" />
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
