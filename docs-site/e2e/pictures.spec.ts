import { expect, test } from '@playwright/test';

// The widths on both sides of where the layout changes, and one between.
for (const width of [320, 679, 680, 759, 760, 980, 1099, 1100, 1440]) {
  test(`shows no picture of a style guide too big to be sharp, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/examples/', '/theme-authors/']) {
      await page.goto(path);
      const pictures = await page.locator('.shot, .live-site img').evaluateAll((images) =>
        Promise.all(
          (images as HTMLImageElement[]).map(async (image) => {
            image.loading = 'eager';
            await image.decode();
            return {
              shown: image.getBoundingClientRect().width,
              pixels: Number(image.getAttribute('width')),
              // With `srcset`, this is the width that `sizes` told the browser to expect.
              expected: image.naturalWidth,
            };
          }),
        ),
      );
      expect(pictures.length).toBeGreaterThan(0);
      for (const { shown, pixels, expected } of pictures) {
        expect(shown * 2, `${path}: two pixels for each of CSS's`).toBeLessThanOrEqual(pixels);
        expect(shown, `${path}: what \`sizes\` says`).toBeLessThanOrEqual(expected + 1);
      }
    }
  });
}
