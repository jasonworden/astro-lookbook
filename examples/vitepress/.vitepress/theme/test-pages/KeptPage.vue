<script setup lang="ts">
// Not a demo: a test page, whose style guide and values go out of the page and come back as they were,
// as in a site that puts its pages in a `<KeepAlive>`.
import { ContrastBadge, Group, HexValue, Story, StyleGuide } from 'vitepress-lookbooklet';
import { ref } from 'vue';

const hasGuide = ref(true);
const hasBadge = ref(true);
</script>

<template>
  <KeepAlive>
    <StyleGuide v-if="hasGuide" title="Kept">
      <template #actions>
        <button type="button" @click="hasGuide = false">Close</button>
        <button type="button" @click="hasBadge = !hasBadge">Swap</button>
      </template>
      <Group title="Values">
        <Story title="Value">
          <KeepAlive>
            <ContrastBadge v-if="hasBadge" fg="--ink" />
            <HexValue v-else token="--ink" />
          </KeepAlive>
        </Story>
        <Story title="Last"><p style="height: 60rem">Tall.</p></Story>
      </Group>
    </StyleGuide>
  </KeepAlive>
  <button v-if="!hasGuide" type="button" @click="hasGuide = true">Open</button>
</template>
