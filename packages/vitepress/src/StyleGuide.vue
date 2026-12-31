<script setup lang="ts">
// The style guide's app, which fills the window: a sidebar and a toolbar around the stories, each
// part with its own scroll. The page around it keeps its own <head>.
//
// The HTML is the same as astro-lookbooklet's (packages/astro/src/StyleGuide.astro), so change both.
import {
  computed,
  defineComponent,
  getCurrentInstance,
  onBeforeUpdate,
  useTemplateRef,
  watch,
} from 'vue';
import { homepage, name as packageName, version } from '../package.json';
import { contentsOf, INTRODUCTION, slug } from './core/contents';
import { pageThemes, type Theme, themeRules, type Themes } from './core/themes';
import { providePage, stopBuildOnError } from './page';
import { runCore } from './run';
import KeyIcon from './KeyIcon.vue';
import SearchIcon from './SearchIcon.vue';
import { isFilled } from './slots';
import StoryList from './StoryList.vue';
import stylesheet from './stylesheet';
import { useStylesheet } from './use-stylesheet';

const props = withDefaults(
  defineProps<{
    title: string;
    /** A small line under the title in the sidebar, such as the site's address. */
    subtitle?: string | undefined;
    /** Where the logo links, such as `/`. Without it, the logo goes to the top. */
    logoHref?: string | undefined;
    /** The attributes that turn each theme on in the site. */
    themes?: Themes;
    /** The only theme that the site has, for one without the other. `themes` isn't used then. */
    theme?: Theme | undefined;
    /** Whether to say what made the style guide: a small menu by the title, and a line at the end. */
    credit?: boolean;
    /** Whether there's a "Back to top" button in the corner once the page's title is out of view. */
    backToTop?: boolean;
  }>(),
  // How VitePress turns its own themes on.
  { themes: () => ({ light: {}, dark: { class: 'dark' } }), credit: true, backToTop: true },
);
const slots = defineSlots<{
  default?(): unknown;
  logo?(): unknown;
  actions?(): unknown;
  links?(): unknown;
  intro?(): unknown;
  footer?(): unknown;
}>();

stopBuildOnError();
if (!stylesheet) {
  // The line is in two pieces, or our own tests would take it for an import.
  throw new Error(
    "VitePress Lookbooklet's plugin is missing. In .vitepress/config, add `lookbooklet()` to " +
      '`vite.plugins`, and this line at the top: import lookbooklet from ' +
      "'vitepress-lookbooklet/plugin'",
  );
}

const NAME = 'VitePress Lookbooklet';
const about = [
  // The first page of the docs, which starts with the install.
  { name: 'Add it to your site', href: homepage },
  { name: 'See more style guides', href: new URL('/examples/', homepage).href },
  { name: "What's new", href: 'https://github.com/jasonworden/lookbooklet/releases' },
];
// So that readers keep their place in the style guide.
const newTab = { target: '_blank', rel: 'noreferrer noopener' };

const shown = computed(() => pageThemes(props.themes, props.theme));
const page = providePage(() => shown.value);
const rules = computed(() => themeRules(shown.value));
// The badges measure the colors of the theme's panels.
watch(rules, () => page.changing());

// The template asks more than once about some slots, and each answer draws the slot. So one lasts until
// the next time that Vue draws the app.
const answers = new Map<keyof typeof slots, boolean>();
onBeforeUpdate(() => answers.clear());
function has(name: keyof typeof slots): boolean {
  const answer = answers.get(name) ?? isFilled(slots[name]);
  answers.set(name, answer);
  return answer;
}

/** Drawn after the stories, and the footer, which can't be known to hold none. */
const TheEnd = defineComponent(() => {
  page.report?.finish();
  return () => null;
});

// On a page that was drawn as the site was built, Vue has its first node here before it draws anything.
// The sidebar has to start with what's in it, which is there to read. The app is one of the nodes after
// that one. Another style guide may come before it.
let drawn: Node | null | undefined = getCurrentInstance()?.vnode.el as Node | null | undefined;
while (drawn && !(drawn instanceof Element && drawn.matches('.sg-app'))) drawn = drawn.nextSibling;
if (drawn) page.groups.value = contentsOf(drawn);

const { isHidden, styled, show } = useStylesheet(stylesheet, !!drawn || !!page.report);

const app = useTemplateRef<HTMLElement>('app');
runCore(app, page, styled);
</script>

<template>
  <!-- The app's own color scheme, in the page so that it's right without JavaScript. Vue takes no
    <style> in a template, and a build drops `v-html` from this. -->
  <component :is="'style'" :innerHTML="rules" />
  <!-- The kit's stylesheet, which leaves with the page. -->
  <link rel="stylesheet" :href="stylesheet" @load="show" @error="show" />

  <!-- With one theme there's no Examples control, so what that would set is set here. -->
  <div ref="app" class="sg-app sg-theme" :data-sg-show="theme" :hidden="isHidden">
    <a class="sg-skip vp-raw" href="#main">Skip to content</a>

    <!-- Beside the content on a wide window. On a narrow one it's a drawer: a native popover, so
      Escape and a click outside close it. -->
    <header id="sg-sidebar" class="sg-sidebar" popover>
      <div class="sg-brand">
        <template v-if="has('logo')">
          <a v-if="logoHref" class="sg-logo sg-logo-link" :href="logoHref" aria-label="Home">
            <slot name="logo" />
          </a>
          <!-- For a pointer only: a keyboard or a screen reader has the first link in the list. -->
          <StoryList v-else v-slot="{ top }" :intro="has('intro')">
            <a class="sg-logo sg-logo-link vp-raw" :href="top" tabindex="-1" aria-hidden="true">
              <slot name="logo" />
            </a>
          </StoryList>
        </template>
        <div class="sg-brand-text" :style="`--sg-title-length: ${title.length}`">
          <!-- All of it opens the menu. With no menu, the title goes to the top. -->
          <button v-if="credit" class="sg-about-button" type="button" popovertarget="sg-about">
            <span class="sg-brand-title">{{ title }}</span>
            <span class="sg-about-row">
              <span v-if="subtitle" class="sg-brand-subtitle">{{ subtitle }}</span>
              <span class="sg-sr">About {{ NAME }}</span>
              <svg class="sg-about-icon" aria-hidden="true" viewBox="0 0 24 24">
                <polyline class="sg-about-line" points="7 10 12 15 17 10" />
              </svg>
            </span>
          </button>
          <template v-else>
            <StoryList v-slot="{ top }" :intro="has('intro')">
              <a class="sg-brand-link sg-brand-title vp-raw" :href="top">{{ title }}</a>
            </StoryList>
            <span v-if="subtitle" class="sg-brand-subtitle">{{ subtitle }}</span>
          </template>
        </div>
      </div>

      <!-- Search needs JavaScript, so its buttons are hidden until search-dialog.ts is there to open it. -->
      <button
        class="sg-search-field"
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        data-sg-search-open
        hidden
      >
        <SearchIcon />
        <span class="sg-search-field-name">Search</span>
        <kbd class="sg-key" aria-hidden="true" data-sg-search-key></kbd>
      </button>

      <nav class="sg-nav" :aria-label="title">
        <ul v-if="has('intro')" class="sg-nav-list">
          <li class="sg-nav-item">
            <a class="sg-nav-link vp-raw" :href="`#${INTRODUCTION.id}`">{{ INTRODUCTION.title }}</a>
          </li>
        </ul>
        <StoryList v-slot="{ groups }" :intro="has('intro')">
          <template v-for="group in groups" :key="slug(group.title)">
            <p :id="`sg-nav-${slug(group.title)}`" class="sg-nav-group">
              <!-- Goes to the first story, which brings the group's banner along. -->
              <a
                class="sg-nav-group-link vp-raw"
                :href="group.stories[0] && `#${group.stories[0].id}`"
                >{{ group.title }}</a
              >
            </p>
            <ul class="sg-nav-list" :aria-labelledby="`sg-nav-${slug(group.title)}`">
              <li v-for="story in group.stories" :key="story.id" class="sg-nav-item">
                <a class="sg-nav-link vp-raw" :href="`#${story.id}`" :data-sg-group="group.title">{{
                  story.title
                }}</a>
              </li>
            </ul>
          </template>
        </StoryList>
      </nav>

      <div v-if="has('links') || has('actions')" class="sg-sidebar-end">
        <nav v-if="has('links')" class="sg-links" aria-label="Site">
          <slot name="links" />
        </nav>
        <div v-if="has('actions')" class="sg-actions">
          <slot name="actions" />
        </div>
      </div>
    </header>

    <!-- Not in the sidebar, whose links are taken for its sections'. It's still the drawer's own popover,
      because its button is in there, so opening it leaves the drawer open. -->
    <div
      v-if="credit"
      id="sg-about"
      class="sg-about"
      role="group"
      :aria-label="`About ${NAME}`"
      popover
    >
      <div class="sg-about-head">
        <span class="sg-about-logo">
          <span class="sg-about-mark"></span>
          <span class="sg-about-word"></span>
        </span>
        <p class="sg-about-package">
          <span class="sg-about-name">{{ packageName }}</span>
          <span class="sg-about-version">v{{ version }}</span>
        </p>
      </div>
      <div class="sg-about-links">
        <a
          v-for="{ name, href } in about"
          :key="name"
          class="sg-about-link"
          :href="href"
          v-bind="newTab"
        >
          {{ name }}<span class="sg-sr">(opens in a new tab)</span>
          <svg class="sg-about-icon" aria-hidden="true" viewBox="0 0 24 24">
            <line class="sg-about-line" x1="7" y1="17" x2="17" y2="7" />
            <polyline class="sg-about-line" points="9 7 17 7 17 15" />
          </svg>
        </a>
      </div>
    </div>

    <div class="sg-toolbar" role="region" aria-label="View">
      <div class="sg-toolbar-content">
        <button class="sg-menu" popovertarget="sg-sidebar" type="button">
          <svg class="sg-menu-icon" aria-hidden="true" viewBox="0 0 24 24">
            <!-- Lines, not a path: `d` is a CSS property too, so the reset would drop it. -->
            <line class="sg-menu-line" x1="4" y1="7" x2="20" y2="7"></line>
            <line class="sg-menu-line" x1="4" y1="12" x2="20" y2="12"></line>
            <line class="sg-menu-line" x1="4" y1="17" x2="14" y2="17"></line>
          </svg>
          <span class="sg-sr">Sections</span>
        </button>
        <!-- For a window where the sidebar is beside the content. sidebar.ts runs it, so it's hidden until then. -->
        <button
          class="sg-collapse"
          type="button"
          aria-controls="sg-sidebar"
          aria-expanded="true"
          title="Hide sidebar"
          data-sg-collapse
          hidden
        >
          <svg class="sg-menu-icon" aria-hidden="true" viewBox="0 0 24 24">
            <!-- kit.css has its shape, as it has the search icon's. -->
            <rect class="sg-menu-line sg-menu-frame"></rect>
            <line class="sg-menu-line" x1="9.5" y1="5" x2="9.5" y2="19"></line>
          </svg>
          <span class="sg-sr">Sidebar</span>
        </button>
        <!-- The section being read, which the sidebar already marks for assistive tech. -->
        <p class="sg-crumbs" aria-hidden="true">
          <span class="sg-crumb-group" data-sg-crumb-group></span>
          <StoryList v-slot="{ first }" :intro="has('intro')">
            <!-- A new element for a new title, because the core writes in this one while it runs. -->
            <span :key="first?.title" class="sg-crumb-title" data-sg-crumb-title>{{
              first?.title
            }}</span>
          </StoryList>
        </p>
        <!-- For when the sidebar, which has the other one, is a drawer or hidden. -->
        <button
          class="sg-search-button"
          type="button"
          aria-haspopup="dialog"
          aria-keyshortcuts="Meta+K Control+K"
          data-sg-search-open
          hidden
        >
          <SearchIcon />
          <span class="sg-sr">Search</span>
        </button>
        <div v-if="!theme" class="sg-samples" data-sg-samples hidden>
          <span id="sg-samples-name" class="sg-samples-name">Examples</span>
          <!-- CSS shows one of these two: the buttons where both panels fit, and the switch elsewhere. -->
          <div class="sg-choices" role="group" aria-labelledby="sg-samples-name">
            <button class="sg-choice" type="button" data-sg-choose="light" aria-pressed="false">
              Light
            </button>
            <button class="sg-choice" type="button" data-sg-choose="dark" aria-pressed="false">
              Dark
            </button>
            <button class="sg-choice" type="button" data-sg-choose="both" aria-pressed="false">
              Both
            </button>
          </div>
          <!-- On means dark, so its name is "Examples Dark". -->
          <button
            class="sg-switch"
            type="button"
            role="switch"
            aria-checked="false"
            aria-labelledby="sg-samples-name sg-switch-dark"
            data-sg-switch
          >
            <!-- A sun (Iconoir) and a moon (Tabler Icons), which phones show in place of the words. -->
            <span class="sg-choice">
              <svg class="sg-choice-icon" aria-hidden="true" viewBox="0 0 24 24">
                <path
                  class="sg-choice-line"
                  d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12M22 12h1M12 2V1M12 23v-1M20 20l-1-1M20 4l-1 1M4 20l1-1M4 4l1 1M1 12h1"
                ></path>
              </svg>
              <span class="sg-choice-name">Light</span>
            </span>
            <span class="sg-choice">
              <svg class="sg-choice-icon" aria-hidden="true" viewBox="0 0 24 24">
                <path
                  class="sg-choice-line"
                  d="M12 3h.4a7.5 7.5 0 0 0 7.9 12.4A9 9 0 1 1 12 3z"
                ></path>
              </svg>
              <span id="sg-switch-dark" class="sg-choice-name">Dark</span>
            </span>
          </button>
        </div>
      </div>
    </div>

    <main id="main" class="sg-main" tabindex="-1">
      <!-- An introduction brings its own. The title in the sidebar is hidden on a narrow window. -->
      <h1 v-if="!has('intro')" class="sg-sr">{{ title }}</h1>
      <div class="sg-content">
        <div v-if="has('intro')" :id="INTRODUCTION.id" class="sg-intro">
          <slot name="intro" />
        </div>
        <slot />
      </div>
      <!-- In <main>, so that a screen reader finds it with the content. app.ts runs it, so it's hidden
        until then. -->
      <button v-if="backToTop" class="sg-top" type="button" data-sg-top hidden>
        <span class="sg-sr">Back to top</span>
        <svg class="sg-top-icon" aria-hidden="true" viewBox="0 0 24 24">
          <line class="sg-top-line" x1="12" y1="19" x2="12" y2="5" />
          <polyline class="sg-top-line" points="6 11 12 5 18 11" />
        </svg>
      </button>
      <footer v-if="has('footer') || credit" class="sg-footer">
        <div class="sg-footer-content">
          <div v-if="has('footer')" class="sg-footer-site">
            <slot name="footer" />
          </div>
          <p v-if="credit" class="sg-credit">
            <span class="sg-credit-mark"></span>Made with
            <a class="sg-credit-link" :href="homepage" v-bind="newTab">
              {{ NAME }}<span class="sg-sr">(opens in a new tab)</span>
            </a>
          </p>
        </div>
      </footer>
      <TheEnd />
    </main>

    <!-- Focus stays in the text box. The arrow keys move through the list, which search-dialog.ts fills. -->
    <dialog class="sg-search" aria-label="Search" data-sg-search>
      <div class="sg-search-bar">
        <SearchIcon />
        <!-- Not type="search", where Escape clears the text in some browsers and closes in others. -->
        <!-- `.attr`, because older versions of Vue set autocorrect as a property, where "off" means on. -->
        <input
          class="sg-search-input"
          type="text"
          role="combobox"
          aria-label="Search sections"
          aria-autocomplete="list"
          aria-controls="sg-search-list"
          aria-expanded="false"
          autocapitalize="off"
          autocomplete="off"
          :autocorrect.attr="'off'"
          enterkeyhint="go"
          placeholder="Search sections"
          spellcheck="false"
        />
        <button class="sg-search-close" type="button">
          <span class="sg-sr">Close search</span>
          <svg class="sg-search-x" aria-hidden="true" viewBox="0 0 24 24">
            <line class="sg-search-line" x1="6" y1="6" x2="18" y2="18"></line>
            <line class="sg-search-line" x1="18" y1="6" x2="6" y2="18"></line>
          </svg>
        </button>
      </div>
      <p class="sg-search-status" role="status"></p>
      <div id="sg-search-list" class="sg-search-list" role="listbox" aria-label="Sections"></div>
      <div class="sg-search-keys">
        <span class="sg-search-hint" aria-hidden="true"
          ><kbd class="sg-key"><KeyIcon name="up" /></kbd
          ><kbd class="sg-key"><KeyIcon name="down" /></kbd> to move</span
        >
        <span class="sg-search-hint" aria-hidden="true"
          ><kbd class="sg-key"><KeyIcon name="enter" /></kbd> to open</span
        >
        <button class="sg-search-hint sg-search-esc" type="button">
          <kbd class="sg-key">Esc</kbd> to close
        </button>
      </div>
    </dialog>
  </div>
</template>
