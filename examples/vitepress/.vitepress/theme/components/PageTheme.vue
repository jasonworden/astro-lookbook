<script setup lang="ts">
// The theme toggle for a style guide's `actions` slot. The word tells it from the kit's own control,
// which is for the samples, and is under it as the kit has "Examples".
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
  flex-direction: column-reverse;
  gap: 0.1875rem;
  padding-top: 0.1875rem; /* as much as under the toggle, so that the two words are level */
  align-items: center;
  color: var(--sg-muted);
  font: 0.6875rem / 0.75rem var(--sg-font);
}
</style>
