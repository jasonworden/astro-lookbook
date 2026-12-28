<script setup lang="ts">
// Not a demo: a test page, with ColorsPage.vue's content in both panels.
import { Group, Story, StyleGuide } from 'vitepress-lookbooklet';
import ColorRules from './ColorRules.vue';
</script>

<template>
  <StyleGuide title="Theme rules">
    <Group title="Colors">
      <Story title="Rules"><ColorRules /></Story>
    </Group>
  </StyleGuide>
</template>
