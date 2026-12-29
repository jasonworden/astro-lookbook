<script setup lang="ts">
// Not a demo: a test page, with the props and combinations of them that no other page has.
import {
  ColorTable,
  ContrastBadge,
  Group,
  HexValue,
  Story,
  StyleGuide,
  Palette,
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

// Seven, which in threes would leave one alone, then a group with no title, and a group of one.
const scale: PaletteGroup[] = [
  {
    title: 'A scale of seven',
    colors: [
      { name: 'Accent', token: '--sg-accent' },
      { name: 'On the accent', token: '--sg-on-accent' },
      { name: 'Mark', token: '--sg-mark' },
      { name: 'Fail', token: '--sg-fail' },
      { name: 'Heading', token: '--sg-heading' },
      { name: 'Text', token: '--sg-text' },
      { name: 'Muted', token: '--sg-muted' },
    ],
  },
  {
    colors: [
      { name: 'Page', token: '--sg-page' },
      { name: 'Line, which is see-through', token: '--sg-line' },
    ],
  },
  { title: 'One', colors: [{ name: 'Mark', token: '--sg-mark' }] },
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
      <Story title="Colors on a ground" plain>
        <p>Bad on purpose: every color here is drawn on the accent, and Mark fails there.</p>
        <ColorTable :groups="onAccent" label="On the accent" ground="--sg-accent" />
      </Story>
      <Story title="One column" plain>
        <ColorTable :groups="scale" label="The same in both" theme="dark" />
      </Story>
      <Story title="Cover" plain>
        <Palette :groups="scale" look="cover" />
      </Story>
      <Story title="Ladders" plain>
        <Palette :groups="scale" look="ladders" />
      </Story>
      <Story title="Tray" plain>
        <Palette :groups="scale" look="tray" :hex="false" />
      </Story>
    </Group>
  </StyleGuide>
</template>
