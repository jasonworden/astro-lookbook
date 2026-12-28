<script setup lang="ts">
// Not a demo: a test page, whose sample is a style guide of its own. The links in its introduction and
// its note have no style of the site's, so they show the browser's look.
import { Group, Story, StyleGuide } from 'vitepress-lookbooklet';
</script>

<template>
  <StyleGuide title="Outer">
    <template #links><a href="/">Home</a></template>
    <template #intro>
      <h1>A style guide in a sample</h1>
      <p>With <a href="/faq/">a plain link</a>.</p>
    </template>
    <Group title="Around">
      <Story title="Style guide" plain>
        <template #note>
          <p>With <a href="/faq/">a plain link</a> too.</p>
        </template>
        <StyleGuide title="Inner">
          <Group title="Inside">
            <Story title="Button"><button type="button">Order</button></Story>
          </Group>
        </StyleGuide>
      </Story>
    </Group>
    <template #footer
      ><p>See <a href="/faq/">a plain link</a>.</p></template
    >
  </StyleGuide>
</template>
