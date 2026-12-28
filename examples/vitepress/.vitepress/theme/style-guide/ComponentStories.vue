<script setup lang="ts">
import { Group, Story } from 'vitepress-lookbooklet';
import Button from '../components/Button.vue';
import ProductCard from '../components/ProductCard.vue';
import UvWarning from '../components/UvWarning.vue';
import { products } from '../site';
</script>

<template>
  <Group title="Components">
    <Story title="Buttons">
      <template #note>
        <p>One filled button in a view. The other one can wait. So can they.</p>
      </template>
      <div class="row">
        <Button>Add to coffin</Button>
        <Button quiet>Sleep on it</Button>
      </div>
    </Story>
    <Story title="UV warning">
      <template #note>
        <p>The sample is a function here, so each theme gets its own weather.</p>
      </template>
      <template #default="{ theme }"><UvWarning :index="theme === 'light' ? 11 : 0" /></template>
    </Story>
    <Story title="Product card" widths>
      <template #note>
        <p>The picture is beside the words where there's room, and over them on a phone.</p>
      </template>
      <ProductCard v-bind="products[0]!" />
    </Story>
    <Story v-slot="{ theme }" title="Text field">
      <div class="field">
        <label :for="`crypt-${theme}`">Crypt or suite number</label>
        <input :id="`crypt-${theme}`" placeholder="Lower level, past the bats" />
      </div>
    </Story>
  </Group>
</template>
