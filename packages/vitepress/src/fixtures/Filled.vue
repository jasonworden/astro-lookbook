<script setup lang="ts">
import Layout from './Layout.vue';
</script>

<template>
  <Layout>
    <template #logo><b>Logo</b></template>
    <template #actions><button type="button">Act</button></template>
    <template #links><a href="/">Home</a></template>
    <template #intro><h1>Welcome</h1></template>
    <template #footer>The end</template>
    <template #note><p>A note.</p></template>
  </Layout>
</template>
