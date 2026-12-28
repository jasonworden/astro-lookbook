<script setup lang="ts">
// Not a demo: a test page, with the props and combinations of them that no other page has.
import {
  ContrastBadge,
  Group,
  HexValue,
  Palette,
  Story,
  StyleGuide,
  type PaletteGroup,
} from 'vitepress-lookbooklet';

const onAccent: PaletteGroup[] = [
  {
    colors: [
      { name: 'Accent', token: '--sg-accent', on: '--sg-on-accent' },
      { name: 'Mark', token: '--sg-mark', as: 'text', level: 'Graphics', min: 2 },
      { name: 'Muted', token: '--sg-muted', as: 'text', level: 'AA large', ground: '--sg-page' },
      { name: 'Unmeasured', token: '--sg-text', as: 'text', on: '--sg-page' },
    ],
  },
];
</script>

<template>
  <StyleGuide title="Props" subtitle="example.com" :credit="false" :back-to-top="false">
    <template #logo>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <circle cx="12" cy="12" r="9"></circle>
      </svg>
    </template>
    <template #intro>
      <h1>Props</h1>
      <p>What no other page passes.</p>
    </template>

    <Group title="Empty" />
    <Group title="Stories">
      <Story title="Plain with widths" plain widths>
        <p>Drawn once, with no buttons.</p>
        <ContrastBadge fg="--sg-text" bg="--sg-page" :min="3" level="AA large" />
      </Story>
      <Story title="Decorative badge">
        <ContrastBadge fg="--sg-muted" level="Decorative" /> <HexValue token="--sg-muted" />
      </Story>
      <Story title="Palette on a ground" plain>
        <Palette :groups="onAccent" label="On the accent" ground="--sg-accent" />
      </Story>
    </Group>
  </StyleGuide>
</template>
