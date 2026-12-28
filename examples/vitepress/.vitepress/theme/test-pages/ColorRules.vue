<script setup lang="ts">
// Not a demo: for a test, some text for each way that a VitePress site can write a theme's color. Each
// is gray but for its own rule. The attribute `data-theme` isn't VitePress's, but some sites set it too.
const rules = [
  'token-root',
  'token-html',
  'token-attribute',
  'dark',
  'html-dark',
  'root-dark',
  'root-not-dark',
  'html-not-dark',
  'attribute-dark',
  'html-attribute-dark',
  'root-attribute-dark',
  'attribute-light',
  'root-not-attribute-dark',
  'html-not-attribute-dark',
  'scoped-dark',
  'scoped-root-not-dark',
];
</script>

<template>
  <div class="color-rules">
    <p v-for="rule in rules" :key="rule" :class="`rule-${rule}`" :data-rule="rule">{{ rule }}</p>
  </div>
</template>

<style>
:root {
  --rule-root: rgb(150 0 0);
}

.dark {
  --rule-root: rgb(255 150 150);
}

html {
  --rule-html: rgb(0 90 0);
}

html.dark {
  --rule-html: rgb(150 255 150);
}

:root[data-theme='light'] {
  --rule-attribute: rgb(0 0 150);
}

:root[data-theme='dark'] {
  --rule-attribute: rgb(150 150 255);
}

.color-rules p {
  margin: 0;
  color: rgb(119 119 119);
}

.color-rules .rule-token-root {
  color: var(--rule-root);
}

.color-rules .rule-token-html {
  color: var(--rule-html);
}

.color-rules .rule-token-attribute {
  color: var(--rule-attribute);
}

.dark .color-rules .rule-dark,
html.dark .color-rules .rule-html-dark,
:root.dark .color-rules .rule-root-dark,
[data-theme='dark'] .color-rules .rule-attribute-dark,
html[data-theme='dark'] .color-rules .rule-html-attribute-dark,
:root[data-theme='dark'] .color-rules .rule-root-attribute-dark {
  color: rgb(255 200 0);
}

:root:not(.dark) .color-rules .rule-root-not-dark,
html:not(.dark) .color-rules .rule-html-not-dark,
[data-theme='light'] .color-rules .rule-attribute-light,
:root:not([data-theme='dark']) .color-rules .rule-root-not-attribute-dark,
html:not([data-theme='dark']) .color-rules .rule-html-not-attribute-dark {
  color: rgb(90 60 0);
}
</style>

<style scoped>
.dark .color-rules .rule-scoped-dark {
  color: rgb(0 220 220);
}

:root:not(.dark) .color-rules .rule-scoped-root-not-dark {
  color: rgb(0 80 80);
}
</style>
