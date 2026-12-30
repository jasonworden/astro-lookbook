---
title: Bring a chair and look up
---

<script setup lang="ts">
import Party from './.vitepress/theme/components/Party.vue';
import { parties } from './.vitepress/theme/site';
</script>

<p class="lede">A star party for anyone awake. We meet when it's dark, and so is this site.</p>

<Party v-for="party in parties" :key="party.name" v-bind="party" />
