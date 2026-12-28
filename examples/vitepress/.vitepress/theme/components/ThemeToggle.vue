<script setup lang="ts">
// The site's own theme toggle. In the style guide it goes at the end of the sidebar. VitePress keeps the choice.
import { useData } from 'vitepress';
import { onMounted, ref } from 'vue';

const { isDark } = useData();

// The page is built without knowing the reader's theme, and Vue has to find it as it was built.
const isMounted = ref(false);
onMounted(() => (isMounted.value = true));
</script>

<template>
  <button
    class="toggle"
    type="button"
    role="switch"
    :aria-checked="isMounted && isDark"
    aria-label="Page dark theme"
    @click="isDark = !isDark"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4"></circle>
      <path
        d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"
      ></path>
    </svg>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4a6 6 0 0 0 8 8 8 8 0 1 1-8-8z"></path>
    </svg>
  </button>
</template>

<style scoped>
/* A sun and a moon in a track, with a knob over the one that's on. */
.toggle {
  display: flex;
  position: relative;
  box-sizing: border-box;
  gap: 0.375rem;
  align-items: center;
  height: 1.875rem;
  padding: 0 0.3125rem;
  border: 1px solid var(--dust);
  border-radius: 1rem;
  background: var(--card);
  color: var(--ink);
  cursor: pointer;
}

.toggle::before {
  content: '';
  position: absolute;
  left: 0.125rem;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  background: var(--blood);
}

.toggle[aria-checked='true']::before {
  translate: 1.5rem 0;
}

.toggle svg {
  position: relative;
  width: 1.125rem;
  height: 1.125rem;
  fill: none;
  stroke: currentcolor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

.toggle[aria-checked='false'] svg:first-child,
.toggle[aria-checked='true'] svg:last-child {
  color: var(--on-blood);
}

@media (prefers-reduced-motion: no-preference) {
  .toggle::before {
    transition: translate 0.15s;
  }
}
</style>
