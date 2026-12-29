<script setup lang="ts">
// The site's style guide, which uses all of the kit. The samples are the components that its pages use.
import { withBase } from 'vitepress';
import { StyleGuide } from 'vitepress-lookbooklet';
import Logo from '../components/Logo.vue';
import PageTheme from '../components/PageTheme.vue';
import ComponentStories from './ComponentStories.vue';
import FoundationStories from './FoundationStories.vue';
</script>

<template>
  <div class="nocturne">
    <StyleGuide title="Nocturne" subtitle="Style guide" :logo-href="withBase('/')">
      <template #logo><Logo /></template>
      <template #actions><PageTheme /></template>
      <template #links><a :href="withBase('/')">Home</a></template>

      <template #intro>
        <h1>Style guide</h1>
        <p class="lede">
          Everything on a site that sells sunscreen to vampires, drawn twice: once in the light,
          which could kill you, and once in the dark, which is home.
        </p>
      </template>

      <template #footer><p class="small">Nocturne. Not tested on humans.</p></template>

      <!-- Groups and stories can be in components of the site's own, at any depth. -->
      <FoundationStories />
      <ComponentStories />
    </StyleGuide>
  </div>
</template>
