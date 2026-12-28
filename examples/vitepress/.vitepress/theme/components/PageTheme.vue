<script setup lang="ts">
// The theme toggle for a style guide's `actions` slot. The word tells it from the kit's own control,
// which is for the samples.
import ThemeToggle from './ThemeToggle.vue';
</script>

<template>
  <div class="page-theme">
    <span aria-hidden="true">Page</span>
    <ThemeToggle />
  </div>
</template>

<style scoped>
.page-theme {
  /* The toggle's colors, from the kit's, so that it also suits a page without the site's styles. */
  --card: var(--sg-page);
  --ink: var(--sg-text);
  --dust: var(--sg-muted);
  --blood: var(--sg-accent);
  --on-blood: var(--sg-on-accent);

  display: flex;
  gap: 0.5rem;
  align-items: center;
  color: var(--sg-muted);
  font: 0.8125rem / 1.5rem var(--sg-font);
}
</style>
