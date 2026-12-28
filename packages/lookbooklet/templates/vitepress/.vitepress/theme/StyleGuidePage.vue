<script setup lang="ts">
import { ContrastBadge, Group, HexValue, Story, StyleGuide } from "vitepress-lookbooklet";
</script>

<template>
  <StyleGuide title="Style guide" subtitle="example.com">
    <template #links>
      <a href="/">Home</a>
      <a href="/about">About</a>
    </template>
    <template #intro>
      <h1>Style guide</h1>
      <p>Every part of the site, in both themes.</p>
    </template>

    <Group title="Foundations">
      <Story title="Link color">
        <template #note><p>For anything you can click.</p></template>
        <ContrastBadge fg="--link" />
        <HexValue token="--link" />
      </Story>
    </Group>

    <Group title="Components">
      <Story title="Button">
        <button class="button" type="button">Order</button>
      </Story>
      <Story v-slot="{ theme }" title="Text field">
        <label :for="`name-${theme}`">Name</label>
        <input :id="`name-${theme}`" />
      </Story>
    </Group>

    <Group title="Guidelines">
      <Story title="Writing" plain>
        <p>Use short sentences.</p>
      </Story>
    </Group>
  </StyleGuide>
</template>

<style>
:root {
  --link: #0a55c4;
}

.dark {
  --link: #86b4ff;
}

.button {
  border: 2px solid var(--link);
  background: none;
  color: var(--link);
}
</style>
