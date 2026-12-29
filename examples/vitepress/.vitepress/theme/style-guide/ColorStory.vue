<script setup lang="ts">
import { ColorTable, Palette, Story, type PaletteGroup } from 'vitepress-lookbooklet';

const colors: PaletteGroup[] = [
  {
    title: 'Brand',
    colors: [
      { name: 'Blood', token: '--blood', on: '--on-blood', level: 'AA', use: 'Buttons and links.' },
      { name: 'Moon', token: '--moon', as: 'text', level: 'AA', use: 'Marks and highlights.' },
    ],
  },
  {
    title: 'Text',
    colors: [
      { name: 'Ink', token: '--ink', as: 'text', level: 'AA' },
      { name: 'Dust', token: '--dust', as: 'text', level: 'AA', use: 'Small print.' },
    ],
  },
  {
    title: 'Surfaces',
    colors: [
      { name: 'Paper', token: '--paper' },
      { name: 'Card', token: '--card' },
      { name: 'Line', token: '--line', as: 'text', level: 'Decorative' },
    ],
  },
];
</script>

<template>
  <Story title="Palette" plain>
    <template #note>
      <p>
        Blood sells, Moon marks, and the rest stays out of the way. Dust is for small print, which
        nobody reads.
      </p>
    </template>
    <Palette :groups="colors" />
  </Story>
  <Story title="Color tokens" plain>
    <ColorTable :groups="colors" />
  </Story>
</template>
