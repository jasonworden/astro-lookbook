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
      {
        name: 'Accent',
        token: '--sg-accent',
        on: '--sg-on-accent',
        use: 'The ground that the rest of these are drawn on.',
      },
      {
        name: 'Mark',
        token: '--sg-mark',
        as: 'text',
        level: 'Graphics',
        min: 2,
        use: 'Fails on purpose: an icon that the accent swallows.',
      },
      {
        name: 'Muted',
        token: '--sg-muted',
        as: 'text',
        level: 'AA large',
        ground: '--sg-page',
        use: 'On the page, not the accent: its own ground wins.',
      },
      {
        name: 'Unmeasured',
        token: '--sg-text',
        as: 'text',
        on: '--sg-page',
        use: 'No level, so nothing is measured.',
      },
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
      <p>
        A test page, not a demo: the props that no other page passes, and a contrast that fails on
        purpose.
      </p>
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
        <p>Bad on purpose: every color here is drawn on the accent, and Mark fails there.</p>
        <Palette :groups="onAccent" label="On the accent" ground="--sg-accent" />
      </Story>
    </Group>
  </StyleGuide>
</template>
