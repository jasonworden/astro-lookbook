<script setup lang="ts">
import { useData, withBase } from 'vitepress';
import Logo from './components/Logo.vue';
import ThemeToggle from './components/ThemeToggle.vue';
import { links } from './site';

const { frontmatter, page } = useData();
</script>

<template>
  <!-- A style guide fills the window, so it's a page with no layout. -->
  <Content v-if="frontmatter.layout === false" />
  <template v-else>
    <header class="site-header">
      <a class="site-name" :href="withBase('/')"><Logo /> Nocturne</a>
      <nav class="site-nav" aria-label="Main">
        <a v-for="[name, href] in links" :key="href" :href="withBase(href)">{{ name }}</a>
      </nav>
      <ThemeToggle />
    </header>
    <main class="site-main">
      <h1>{{ page.title }}</h1>
      <Content />
    </main>
    <footer class="site-footer">
      <p>Nocturne. Not tested on humans. <a :href="withBase('/style-guide/')">Style guide</a></p>
    </footer>
  </template>
</template>
