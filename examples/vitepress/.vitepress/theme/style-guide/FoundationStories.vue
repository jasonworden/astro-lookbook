<script setup lang="ts">
import { Group, Story } from 'vitepress-lookbooklet';
import ColorStory from './ColorStory.vue';
</script>

<template>
  <Group title="Foundations">
    <ColorStory />
    <Story title="Type">
      <h2 class="sample-heading">Outlive the summer</h2>
      <p>Body text is the system's own font, because we've seen typefaces come and go.</p>
      <p class="small">Small print, for side effects such as sparkling.</p>
    </Story>
    <Story title="Writing" plain>
      <ul class="rules">
        <li>Say "daytime", not "the enemy".</li>
        <li>Never promise a tan.</li>
        <li>Don't invite yourself in. Ask first.</li>
      </ul>
    </Story>
  </Group>
</template>
