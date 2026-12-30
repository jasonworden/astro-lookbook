<script setup lang="ts">
// The style guide of a site with one theme. `theme="dark"` says which, and that's all there is to set:
// each example is drawn once, and nothing on the page offers a light theme.
import {
  ColorTable,
  Group,
  Palette,
  Story,
  StyleGuide,
  type PaletteGroup,
} from 'vitepress-lookbooklet';
import Button from './components/Button.vue';
import Logo from './components/Logo.vue';
import Party from './components/Party.vue';
import { parties } from './site';

const colors: PaletteGroup[] = [
  {
    title: 'Sky',
    colors: [
      { name: 'Night', token: '--night', use: 'The page.' },
      { name: 'Cloud', token: '--cloud', use: 'Cards and fields.' },
      { name: 'Line', token: '--line', as: 'text', level: 'Decorative' },
    ],
  },
  {
    title: 'Light',
    colors: [
      { name: 'Star', token: '--star', on: '--on-star', level: 'AA', use: 'Buttons and links.' },
      { name: 'Moonlight', token: '--moonlight', as: 'text', level: 'AA', use: 'Text.' },
      { name: 'Haze', token: '--haze', as: 'text', level: 'AA', use: 'Small print.' },
    ],
  },
];
</script>

<template>
  <StyleGuide title="Umbra" subtitle="Style guide" logo-href="/" theme="dark">
    <template #logo><Logo /></template>
    <template #links><a href="/">Home</a></template>

    <template #intro>
      <h1>Style guide</h1>
      <p class="lede">
        Every part of a site for people who look at the sky at night. It's dark, all the time.
      </p>
    </template>

    <Group title="Foundations">
      <Story title="Palette" plain>
        <Palette :groups="colors" />
      </Story>
      <Story title="Color tokens" plain>
        <ColorTable :groups="colors" />
      </Story>
      <Story title="Type">
        <h2 class="sample-heading">Clear skies from ten</h2>
        <p>Body text is the system's own font.</p>
        <p class="small">Small print, for what to do if it rains.</p>
      </Story>
    </Group>

    <Group title="Components">
      <Story title="Buttons">
        <template #note>
          <p>One filled button in a view. Star is bright, so use it once.</p>
        </template>
        <div class="row">
          <Button>Join a party</Button>
          <Button quiet>Save a spot</Button>
        </div>
      </Story>
      <Story title="Party" widths>
        <template #note>
          <p>On one line where there's room, and in a stack on a phone.</p>
        </template>
        <Party v-bind="parties[0]!" />
      </Story>
      <Story title="Text field">
        <template #note>
          <p>The example is on the page once, so its id can be a plain one, with no theme in it.</p>
        </template>
        <div class="field">
          <label for="telescope">Your telescope</label>
          <input id="telescope" placeholder="Or binoculars, or eyes" />
        </div>
      </Story>
    </Group>
  </StyleGuide>
</template>
