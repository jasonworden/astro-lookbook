---
title: Tabs in a style guide
layout: false
titleTemplate: false
---

<script setup lang="ts">
// Not a demo: a test page, with VitePress's tabs in it, which are radio buttons.
import { Group, Story, StyleGuide } from 'vitepress-lookbooklet';
</script>

<StyleGuide title="Tabs">
<Group title="Components">
<Story title="Code group">
<div class="vp-doc">

::: code-group

```sh [npm]
npm install garlic
```

```sh [pnpm]
pnpm add garlic
```

:::

</div>
</Story>
</Group>
</StyleGuide>
