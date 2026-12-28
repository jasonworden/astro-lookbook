<script setup lang="ts">
// A site's layout, which passes every slot on whether or not the page filled it.
import { Group, Story, StyleGuide } from '../index';

withDefaults(defineProps<{ logoHref?: string; credit?: boolean; backToTop?: boolean }>(), {
  credit: true,
  backToTop: true,
});
</script>

<template>
  <StyleGuide title="Forwarded" :logo-href="logoHref" :credit="credit" :back-to-top="backToTop">
    <template #logo><slot name="logo" /></template>
    <template #actions><slot name="actions" /></template>
    <template #links><slot name="links" /></template>
    <template #intro><slot name="intro" /></template>
    <template #footer><slot name="footer" /></template>
    <Group title="Group">
      <Story title="Only story">
        <template #note><slot name="note" /></template>
        <p>Sample</p>
      </Story>
    </Group>
  </StyleGuide>
</template>
