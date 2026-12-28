<script setup lang="ts">
// Slots that are filled with nothing to see.
import Layout from './Layout.vue';
</script>

<template>
  <Layout>
    <template #logo>{{ ' ' }}</template>
    <template #actions><!-- Nothing yet. --></template>
    <template #links>
      <!-- One. -->
      <!-- Two. -->
    </template>
    <template #intro><h1 v-if="false">Never</h1></template>
    <template #footer>{{ null }}</template>
    <template #note><template v-for="note in []" :key="note">A note</template></template>
  </Layout>
</template>
