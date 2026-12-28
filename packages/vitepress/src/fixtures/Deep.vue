<script setup lang="ts">
// A component of a site's, with a group and stories in it, or another of itself.
import { Group, Story } from '../index';

defineProps<{ name: string; depth?: number }>();
</script>

<template>
  <div>
    <Deep v-if="depth" :name="name" :depth="depth - 1" />
    <Group v-else :title="`${name} group`">
      <Story :title="`${name} one`">One</Story>
      <div>
        <Story :title="`${name} two`">Two</Story>
      </div>
    </Group>
  </div>
</template>
