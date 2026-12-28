import { defineConfig } from "vitepress";
import lookbooklet from "vitepress-lookbooklet/plugin";

export default defineConfig({
  vite: { plugins: [lookbooklet()] },
});
