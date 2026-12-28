<script setup lang="ts">
// Not a demo: a test page, with the least a style guide can have, and a theme toggle to see it both
// ways. It shows the kit's default look, on a site with VitePress's styles.
import { Group, Story, StyleGuide } from 'vitepress-lookbooklet';
import PageTheme from '../components/PageTheme.vue';
</script>

<template>
  <StyleGuide title="Minimal">
    <template #actions><PageTheme /></template>
    <Group title="Components">
      <Story title="Button">
        <button type="button">Order</button>
      </Story>
    </Group>
  </StyleGuide>
</template>
