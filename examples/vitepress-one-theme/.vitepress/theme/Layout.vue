<script setup lang="ts">
import { useData, withBase } from 'vitepress';
import Logo from './components/Logo.vue';

const { frontmatter, page } = useData();
</script>

<template>
  <!-- A style guide fills the window, so it's a page with no layout. -->
  <Content v-if="frontmatter.layout === false" />
  <template v-else>
    <header class="site-header">
      <a class="site-name" :href="withBase('/')"><Logo /> Umbra</a>
    </header>
    <main class="site-main">
      <h1>{{ page.title }}</h1>
      <Content />
    </main>
    <footer class="site-footer">
      <p>Umbra. Red torches only. <a :href="withBase('/style-guide/')">Style guide</a></p>
    </footer>
  </template>
</template>
