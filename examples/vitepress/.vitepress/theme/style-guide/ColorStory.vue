<script setup lang="ts">
import { ContrastBadge, HexValue, Story } from 'vitepress-lookbooklet';

const colors = [
  ['Ink', '--ink'],
  ['Blood', '--blood'],
  ['Moon', '--moon'],
  ['Dust', '--dust'],
] as const;
</script>

<template>
  <Story title="Colors">
    <template #note>
      <p>Each ratio is against the page. Dust is for small print, which nobody reads.</p>
    </template>
    <ul class="swatches">
      <li v-for="[name, token] in colors" :key="token">
        <span class="swatch" :style="`background: var(${token})`"></span>
        <span class="swatch-name">{{ name }}</span>
        <ContrastBadge :fg="token" />
        <HexValue :token="token" />
      </li>
    </ul>
  </Story>
</template>
