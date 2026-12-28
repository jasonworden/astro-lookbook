<script setup lang="ts">
// A page whose stories a test can change.
import { ContrastBadge, Group, Story, StyleGuide } from '../index';

export interface LivePage {
  intro: boolean;
  groups: { title: string; stories: { title: string; id?: string; widths?: boolean }[] }[];
  fg: string;
}

defineProps<{ page: LivePage }>();
</script>

<template>
  <StyleGuide title="Live">
    <template #intro><h1 v-if="page.intro">Welcome</h1></template>
    <div>
      <Group v-for="group in page.groups" :key="group.title" :title="group.title">
        <Story v-for="story in group.stories" :key="story.id ?? story.title" v-bind="story">
          <ContrastBadge :fg="page.fg" />
        </Story>
      </Group>
    </div>
  </StyleGuide>
</template>
