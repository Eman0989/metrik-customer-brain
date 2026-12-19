import { chromium } from "playwright";
import { frontend, preflight } from "./preflight.mjs";
await preflight();
const browser = await chromium.launch({
  headless: false,
  channel: process.env.METRIK_BROWSER || undefined,
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(frontend);
  console.log("Use Pick locator. Save matching selectors in selectors.json. Resume to close.");
  await page.pause();
} finally {
  await browser.close();
}
