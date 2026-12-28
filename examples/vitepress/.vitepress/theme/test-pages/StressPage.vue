<script setup lang="ts">
// Not a demo: a test page, on a site whose styles get in the way as much as they can. The demo is
// StyleGuidePage.vue. Its stylesheet is in public/, and the page's frontmatter links to it, because
// VitePress would load any other on every page.
import { inBrowser, useData } from 'vitepress';
import {
  ContrastBadge,
  Group,
  HexValue,
  Story,
  StyleGuide,
  type Themes,
} from 'vitepress-lookbooklet';
import { onUnmounted } from 'vue';

const themes: Themes = { light: { class: 'light' }, dark: { class: 'dark' } };

// The page starts dark, whatever the reader has chosen for the rest of the site. VitePress sets that
// choice as it starts, so this puts the theme back before the kit looks at it.
const { isDark } = useData();
const setDark = (dark: boolean) => document.documentElement.classList.toggle('dark', dark);
if (inBrowser) setDark(true);
onUnmounted(() => setDark(isDark.value));
</script>

<template>
  <StyleGuide title="Stress test" subtitle="example.com" :themes="themes">
    <template #logo>
      <svg class="logo" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9"></circle>
      </svg>
    </template>
    <template #actions>
      <button
        class="compact"
        type="button"
        title="A stand-in for whatever a site puts in the actions slot, such as a theme toggle. It does nothing."
      >
        Act
      </button>
    </template>
    <template #links><a href="/">Home</a></template>
    <template #intro>
      <h1>Stress test</h1>
      <p>Everything the site is made of.</p>
    </template>
    <template #footer><span>Not for sale.</span></template>

    <Group title="Foundations">
      <Story title="Colors">
        <template #note>
          <p>The link color is for text. The faint one is for decoration.</p>
        </template>
        Link <ContrastBadge fg="--site-link" /> <HexValue token="--site-link" /><br />
        Faint <ContrastBadge fg="--site-faint" />
        <HexValue token="--site-faint" />
      </Story>
      <Story title="Writing" plain>
        <div class="writing">
          <p>Say what it does. Leave out the adjectives.</p>
        </div>
      </Story>
    </Group>

    <Group title="Components">
      <Story id="hazards" title='Garlic &amp; stakes &gt; "holy water"'>
        <p>Mirrors, crosses and <a href="#hazards">wolfsbane</a>.</p>
      </Story>
      <Story title="Order button" widths>
        <template #note><p>Each copy has its own id, so the sample is a function.</p></template>
        <template #default="{ theme }">
          <button :id="`order-${theme}`" type="button">
            Order<span class="hidden-label">for the crypt</span>
          </button>
        </template>
      </Story>
    </Group>
  </StyleGuide>
</template>
