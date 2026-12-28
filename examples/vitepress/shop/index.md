---
title: Shop
---

<script setup lang="ts">
import ProductCard from '../.vitepress/theme/components/ProductCard.vue';
import { products } from '../.vitepress/theme/site';
</script>

<ProductCard v-for="product in products" :key="product.name" v-bind="product" />
