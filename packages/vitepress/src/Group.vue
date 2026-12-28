<script setup lang="ts">
// A set of stories under one banner, listed under the same title in the sidebar.
import { reportGroup, restartOnChange, usePage } from './page';

const props = defineProps<{ title: string }>();
defineSlots<{ default?(): unknown }>();

const page = usePage(`The group "${props.title}"`);
reportGroup(page, props.title);
restartOnChange(() => props.title, page);
</script>

<template>
  <div :data-sg-group="title" class="sg-group">
    <h2 class="sg-group-title">{{ title }}</h2>
    <slot />
  </div>
</template>
