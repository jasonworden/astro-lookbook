<script setup lang="ts">
defineProps<{ quiet?: boolean }>();
</script>

<template>
  <button class="button" :class="quiet && 'button-quiet'" type="button"><slot /></button>
</template>
