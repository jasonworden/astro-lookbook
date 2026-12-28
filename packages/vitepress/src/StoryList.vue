<script setup lang="ts">
// Gives its slot what the page's stories are, for the parts of the app that come before them in the page.
// While the site is built, it waits until they have all been drawn.
import { computed, onServerPrefetch } from 'vue';
import { INTRODUCTION, type Section, type SectionGroup } from './core/contents';
import { usePage } from './page';

const props = defineProps<{ intro: boolean }>();
defineSlots<{
  /** `first` is the page's first section, and `top` is the address that goes there. */
  default(props: { groups: SectionGroup[]; first: Section | undefined; top: string }): unknown;
}>();

const { groups, report } = usePage('The list of stories');
onServerPrefetch(() => report?.all);

const first = computed(() =>
  props.intro ? INTRODUCTION : groups.value.flatMap((group) => group.stories)[0],
);
const top = computed(() => `#${first.value?.id ?? ''}`);
</script>

<template>
  <slot :groups="groups" :first="first" :top="top" />
</template>
