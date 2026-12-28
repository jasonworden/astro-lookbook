/// <reference types="vitepress/client" />
// VitePress's default theme, for its styles, with the shop's own layout.
import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme-without-fonts';
import Layout from './Layout.vue';
import './styles/site.css';

export default { extends: DefaultTheme, Layout } satisfies Theme;
