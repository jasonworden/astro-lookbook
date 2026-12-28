<script setup lang="ts">
// Not a demo: a test page, whose stories change while it's open.
import { ContrastBadge, Group, HexValue, Story, StyleGuide } from 'vitepress-lookbooklet';
import { ref } from 'vue';

const hasLate = ref(false);
const lastTitle = ref('Last');
</script>

<template>
  <StyleGuide title="Live">
    <template #actions>
      <button type="button" @click="hasLate = !hasLate">Toggle</button>
      <button type="button" @click="lastTitle = 'Finale'">Rename</button>
    </template>
    <template #intro><h1>Stories that change</h1></template>

    <Group title="Always here">
      <Story title="Links">
        <template #note>
          <p>In a note, <a class="to-last" href="#last">to the last one</a>.</p>
        </template>
        <p>In a sample, <a class="to-last" href="#last">to the last one</a>.</p>
      </Story>
      <Story title="Sized" widths>
        <p style="height: 40rem">Tall, with <ContrastBadge fg="--ink" /> in it.</p>
      </Story>
    </Group>

    <Group title="Not always">
      <Story v-if="hasLate" title="Late">
        <template #note>
          <p>A note that came late, <a class="to-last" href="#last">to the last one</a>.</p>
        </template>
        <ContrastBadge fg="--blood" /> <HexValue token="--blood" />
      </Story>
      <Story id="last" :title="lastTitle">
        <p style="height: 60rem">The tallest.</p>
      </Story>
    </Group>
  </StyleGuide>
</template>
