---
name: verify
description: Use a change the way a person would, in a real browser, and show the reviewer what you saw. Run it before opening a pull request that changes how a component or a docs page looks or behaves. Skip it for tokens, scripts, tooling and wording.
---

# Verify a change by using it

Tests and checks say the code is right. This says the change is right: you open it, use it, and hand the reviewer
something to judge. Work from the repo root of the checkout that holds the change.

## 1. Start the docs site

```sh
npm ci                                                      # a new checkout only
npm run build -w @cruglobal/cornerstone-components
(cd packages/docs && npm run dev -- --port 4567)            # may return and keep running on its own
(cd packages/docs && npx --no -- astro dev stop)            # when you are done
```

Pages are at `http://localhost:4567/cornerstone-design-system/`, such as `components/dialog/`. Pick another port if that
one is taken, so you never look at someone else's checkout.

**The site shows a copy of the last build.** After a component edit, build again and restart it, or you are checking the
old version.

If the page has no example that shows the change, add one when readers would want it. Otherwise use a preview page
(step 4).

## 2. Use it

Drive it with Playwright, which is already installed. Keep the script outside the repo and run it from the repo root. In a
new cloud machine, run `npx --no -- playwright install --with-deps chromium webkit` first.

```js
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.cwd()}/`)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
page.on('console', message => message.type() === 'error' && console.log('ERROR', message.text()));
page.on('pageerror', error => console.log('ERROR', error.message));
page.on('response', response => response.status() >= 400 && console.log(response.status(), response.url()));
await page.goto('http://localhost:4567/cornerstone-design-system/components/dialog/');
await page.waitForFunction(() => customElements.get('cs-dialog'));
```

- **Compare with `main`.** Run the same script against `https://cruglobal.github.io/cornerstone-design-system/`, which
  shows `main`. What differs is your change. What is wrong in both was there before, so report it and leave it.
- **Do what a person would do with it**, start to finish, with a mouse. Then do it again with only the keyboard, and
  check where focus is after each step.
- **Try something that should fail or do nothing**: a disabled control, an empty required field, Escape halfway through,
  a double click, very long text.
- **Look at the parts next to it.** A change to a shared component shows up in the ones that use it.
- **Use Safari's engine too, and a zoomed page.** Run the same script with `webkit` in place of `chromium`, and once more
  with `document.body.style.zoom = 0.9`. A progress ring that was right in Chromium drew the wrong amount there
  (UIUX-501).
- **Look at the screenshots you take.** Compare Cru and FamilyLife, each in light and dark, and 375px wide when layout
  could change. The docs site's header menu switches the brand and scheme, and so does the bar on a preview page.

Fix what you find, then go through it again.

## 3. Choose what the reviewer gets

- **Only the look changed, and a still picture shows it:** before and after screenshots.
- **Anything the reviewer has to use to judge**, such as a behavior, a state, focus, motion or timing: a page they can
  use. When in doubt, choose this one.

## 4. Make the page

Write only the body: a heading, one or two sentences on what changed and what to try, and the examples. For screenshots,
write `<img src="before.png" alt="Before: …">` and the after beside it. Then, with full paths for both files:

```sh
cd packages/components
node scripts/preview-page.js <body.html> <out.html> --title "Dialog keeps focus"
```

It puts this checkout's components, both brands, icons and images into one file, with a bar to switch brand, scheme and
width. Open that file in the browser and use it once yourself. Then publish it as a private artifact, and give its link in
your reply and in the pull request's Evidence. Only the person whose account you use can open it until they share it, so
say that in the pull request. If you cannot publish, give the file's path.

Keep the body and the page outside the repo.

## 5. Say what you saw

Stop the docs site. Report, in the pull request's Evidence and in your reply: what you did, what happened, what you
tried that should fail, the link, and what you did not check. This does not cover a screen reader, a real phone or real
Safari, so never say it did.
