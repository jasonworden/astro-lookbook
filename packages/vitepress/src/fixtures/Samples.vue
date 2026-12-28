<script setup lang="ts">
// One story for each way of writing a sample.
import { ContrastBadge, Group, HexValue, Story, StyleGuide } from '../index';
</script>

<template>
  <StyleGuide title="Samples" subtitle="example.com">
    <Group title="Samples">
      <Story title="Markup"
        ><p>Plain <b>markup</b></p></Story
      >
      <Story v-slot="{ theme }" title="With its theme">
        <p :id="`sample-${theme}`">{{ theme }}</p>
      </Story>
      <Story id="own-id" title="Widths" widths>
        <template #note><p>A note.</p></template>
        <template #default="{ theme }">Wide {{ theme }}</template>
      </Story>
      <Story title="Plain" plain widths>
        <p>
          <ContrastBadge fg="--link" /><ContrastBadge
            fg="--link"
            bg="--page"
            :min="3"
            level="Graphics"
          />
          <HexValue token="--link" />
        </p>
      </Story>
    </Group>
  </StyleGuide>
</template>
