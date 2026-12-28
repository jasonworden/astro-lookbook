<script setup lang="ts">
defineProps<{ quiet?: boolean }>();
</script>

<template>
  <button class="button" :class="{ 'button-quiet': quiet }" type="button"><slot /></button>
</template>
