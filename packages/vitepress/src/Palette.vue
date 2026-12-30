<script setup lang="ts">
// A site's colors at a glance: every color once, on each theme's page, in one of four looks. A ColorTable
// has where each is used and its contrast. Both take the same groups.
//
//   <Story title="Palette" plain>
//     <Palette :groups="[{ title: 'Brand', colors: [{ name: 'Pink', token: '--pink' }] }]" />
//   </Story>
//
// It draws the site's themes itself, so it goes in a `plain` Story. Every look has the same elements, and
// kit.css does the rest.
import { blockStyle, type PaletteGroup, type PaletteLook } from './core/palette';
import type { PageTheme } from './core/themes';
import { restartOnChange, usePage } from './page';

const props = withDefaults(
  defineProps<{
    groups: PaletteGroup[];
    look?: PaletteLook;
    /** Whether each color has its value on it. */
    hex?: boolean;
  }>(),
  { look: 'chips', hex: true },
);

const page = usePage('A Palette');
restartOnChange(() => JSON.stringify([props.groups, props.hex]), page);

// The class goes after the kit's own, whose styles look for one at the start.
const withoutClass = (attributes: PageTheme['attributes']) => ({ ...attributes, class: undefined });
</script>

<template>
  <div class="sg-palette-box">
    <div class="sg-palette-strips" :data-look="look">
      <div
        v-for="{ theme, attributes } in page.themes()"
        :key="theme"
        class="sg-panel sg-palette-strip sg-theme"
        :class="attributes.class"
        :data-sg-panel="theme"
        v-bind="withoutClass(attributes)"
      >
        <span v-if="page.themes().length > 1" class="sg-palette-strip-label">{{ theme }}</span>
        <div class="sg-palette-runs" :style="`--sg-rest:${groups.length - 1}`">
          <div v-for="(group, index) in groups" :key="index" class="sg-palette-group">
            <span v-if="group.title" class="sg-palette-group-title">{{ group.title }}</span>
            <div class="sg-palette-run" role="list" :style="`--sg-count:${group.colors.length}`">
              <span
                v-for="color in group.colors"
                :key="color.token + color.name"
                class="sg-palette-block"
                role="listitem"
                :style="blockStyle(color.token)"
              >
                <i></i>
                <span class="sg-palette-block-name">{{ color.name }}</span>
                <!-- Faint on purpose, and in the ColorTable for everyone. -->
                <span
                  v-if="hex"
                  class="sg-palette-block-hex"
                  :data-hex-text="color.token"
                  aria-hidden="true"
                  hidden
                ></span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
