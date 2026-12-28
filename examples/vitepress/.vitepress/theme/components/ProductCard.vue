<script setup lang="ts">
// Picture beside the words where there's room, and over them where there isn't.
import Button from './Button.vue';
import Logo from './Logo.vue';

defineProps<{ name: string; price: string; text: string }>();
</script>

<template>
  <article class="product">
    <div class="product-body">
      <div class="product-picture"><Logo /></div>
      <div class="product-words">
        <p class="product-name">{{ name }}</p>
        <p>{{ text }}</p>
        <p class="product-price">{{ price }}</p>
        <Button>Add to coffin</Button>
      </div>
    </div>
  </article>
</template>
