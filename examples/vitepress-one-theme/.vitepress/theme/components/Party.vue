<script setup lang="ts">
import Button from './Button.vue';

defineProps<{ date: string; name: string; place: string }>();
</script>

<template>
  <article class="party">
    <div class="party-body">
      <p class="party-date">{{ date }}</p>
      <div>
        <p class="party-name">{{ name }}</p>
        <p class="party-place">{{ place }}</p>
      </div>
      <div><Button quiet>Save a spot</Button></div>
    </div>
  </article>
</template>
