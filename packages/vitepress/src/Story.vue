<script setup lang="ts">
// One section of the style guide: its heading, a note, and its sample in a light and a dark panel, or
// in one panel on a site with one theme.
//
// The sample is written once and drawn in each panel. When it has to know the theme, such as to
// give each copy its own id, it takes it from the slot:
//
//   <Story title="Buttons" v-slot="{ theme }">
//     <a class="button" :id="`button-${theme}`">Read more</a>
//   </Story>
//
// With a note as well, both go in templates: `<template #note>` and `<template #default="{ theme }">`.
//
// With `widths`, Desktop and Mobile buttons draw the sample at either width, for one that changes shape
// with the room it has. It should go by its container's width, because the window's doesn't change.
//
// With `plain`, it's drawn once, on the page's own background, with no panels.
import { computed } from 'vue';
import { slug } from './core/contents';
import type { PageTheme, Theme } from './core/themes';
import { reportStory, restartOnChange, usePage } from './page';
import { isFilled } from './slots';

const props = defineProps<{
  title: string;
  /** Made from the title if left out. */
  id?: string | undefined;
  plain?: boolean;
  widths?: boolean;
}>();
defineSlots<{
  /** `theme` is the panel's. With `plain` there's no panel, and no theme. */
  default?(props: { theme: Theme }): unknown;
  note?(): unknown;
}>();

const NO_THEME = {} as { theme: Theme };

const page = usePage(`The story "${props.title}"`);
const id = computed(() => props.id ?? slug(props.title));
const hasWidths = computed(() => props.widths && !props.plain);
reportStory(page, () => ({ id: id.value, title: props.title }));
restartOnChange(() => [props.title, id.value, props.plain, props.widths].join(), page);

// The class goes after the kit's own, whose styles look for one at the start.
const withoutClass = (attributes: PageTheme['attributes']) => ({ ...attributes, class: undefined });
</script>

<template>
  <section
    :data-sg-story="title"
    :data-sg-id="id"
    :data-sg-width="hasWidths ? 'mobile' : undefined"
    class="sg-story"
    :aria-labelledby="id"
  >
    <h3 :id="id" class="sg-title">
      <a class="sg-title-link vp-raw" :href="`#${id}`">{{ title }}</a>
    </h3>
    <div v-if="isFilled($slots.note)" class="sg-note">
      <slot name="note" />
    </div>
    <div
      v-if="hasWidths"
      class="sg-widths"
      role="group"
      :aria-label="`${title} width`"
      data-sg-widths
      hidden
    >
      <button class="sg-choice" type="button" data-sg-choose-width="desktop" aria-pressed="false">
        Desktop
      </button>
      <button class="sg-choice" type="button" data-sg-choose-width="mobile" aria-pressed="true">
        Mobile
      </button>
    </div>
    <slot v-if="plain" v-bind="NO_THEME" />
    <div v-else class="sg-panels">
      <div
        v-for="{ theme, attributes } in page.themes()"
        :key="theme"
        class="sg-panel sg-theme"
        :class="attributes.class"
        :data-sg-panel="theme"
        v-bind="withoutClass(attributes)"
      >
        <p v-if="page.themes().length > 1" class="sg-panel-label">{{ theme }}</p>
        <div class="sg-sample">
          <div v-if="widths" class="sg-canvas">
            <slot :theme="theme" />
          </div>
          <slot v-else :theme="theme" />
        </div>
      </div>
    </div>
  </section>
</template>
