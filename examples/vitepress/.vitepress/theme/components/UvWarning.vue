<script setup lang="ts">
defineProps<{ index: number }>();
</script>

<template>
  <p class="uv" :class="{ 'uv-danger': index > 0 }">
    <strong>UV {{ index }}.</strong>{{ index > 0 ? ' Stay in the crypt.' : ' Go on out.' }}
  </p>
</template>
