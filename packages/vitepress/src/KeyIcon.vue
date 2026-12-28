<script setup lang="ts">
// The symbol on a key, in the middle of its box. Fonts draw ↵ higher than the arrows, or not at all.
const props = defineProps<{ name: 'up' | 'down' | 'enter' }>();
const lines = {
  up: ['12,19 12,5', '6,11 12,5 18,11'],
  down: ['12,5 12,19', '6,13 12,19 18,13'],
  enter: ['19,6 19,13 5,13', '10,8 5,13 10,18'],
}[props.name];
</script>

<template>
  <svg class="sg-key-icon" aria-hidden="true" viewBox="0 0 24 24">
    <polyline v-for="points in lines" :key="points" class="sg-search-line" :points="points" />
  </svg>
</template>
