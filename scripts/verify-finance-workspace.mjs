import { build } from "esbuild";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const out = path.resolve("output/finance-story-verification");
await fs.mkdir(out, { recursive: true });
await build({
  entryPoints: ["__tests__/browser/financeStory.entry.tsx"],
  outfile: path.join(out, "fixture.js"),
  bundle: true,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"test"', __DEV__: "false" },
  alias: { "react-native": "react-native-web" },
  resolveExtensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".js"],
  loader: { ".ttf": "dataurl" },
  plugins: [
    {
      name: "explicit-test-boundaries",
      setup(b) {
        b.onResolve(
          {
            filter:
              /^(expo-router|@\/providers|@\/components\/PageErrorBoundary|@\/lib\/safeArea|@expo\/vector-icons)$/,
          },
          (args) => ({ path: args.path, namespace: "test-boundary" }),
        );
        b.onLoad({ filter: /.*/, namespace: "test-boundary" }, (args) => ({
          loader: "js",
          contents:
            args.path === "expo-router"
              ? `export const usePathname=()=>'/finance-hub';export const useRouter=()=>({push:route=>{document.documentElement.dataset.testRoute=route}});`
              : args.path === "@/lib/safeArea"
                ? `export const useSafeAreaInsetsCompat=()=>({top:0,left:0,right:0,bottom:0});`
                : args.path === "@/components/PageErrorBoundary"
                  ? `export const PageErrorBoundary=({children})=>children;`
                  : args.path === "@expo/vector-icons"
                    ? `export const Ionicons=()=>null;`
                    : `export const useSupabase=()=>({});export const useTenant=()=>({});`,
        }));
      },
    },
  ],
});
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    let data, type;
    if (pathname === "/") {
      data =
        '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"/><style>html,body,#root{margin:0;min-height:100%;background:#0a0a0a;font-family:Georgia,serif}button{font-family:inherit}</style></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>';
      type = "text/html";
    } else {
      const root = pathname === "/fixture.js" ? out : path.resolve("public");
      const file = path.resolve(
        root,
        pathname === "/fixture.js" ? "fixture.js" : "." + pathname,
      );
      if (!file.startsWith(root + path.sep)) throw Error("Invalid path");
      data = await fs.readFile(file);
      type = file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".mp4")
          ? "video/mp4"
          : file.endsWith(".jpg")
            ? "image/jpeg"
            : "image/webp";
    }
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
try {
  let page = await browser.newPage({
    viewport: { width: 1536, height: 1000 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("same key"))
      errors.push(message.text());
  });
  await page.goto(url + "?fixture");
  await page.locator(".finance-story-card").first().waitFor();
  assert.equal(
    await page.locator("html").getAttribute("data-finance-preview-ready"),
    null,
    "Mounting a regular finance workspace never signals demo readiness",
  );
  assert(
    (
      await page
        .locator(".finn-workspace h2")
        .evaluate((el) => getComputedStyle(el).fontFamily)
    ).includes("Segoe UI"),
    "Workspace explicitly supplies readable sans-serif despite host serif font",
  );
  assert.equal(
    await page
      .locator(".finance-work-items")
      .evaluate((el) => getComputedStyle(el).overflowY),
    "auto",
    "Bounded task list scrolling",
  );
  await page.waitForTimeout(80);
  assert(
    await page
      .locator(".finance-stage-hero")
      .evaluate((el) => el.getBoundingClientRect().top >= 0),
    "Hero visible at entry",
  );
  assert.equal(
    await page.locator(".finance-ops-ring").count(),
    0,
    "No chart in Finn Workspace",
  );
  const surfaces = await page.evaluate(() =>
    [".finance-finn-panel", ".finn-workspace"].map((sel) => {
      const s = getComputedStyle(document.querySelector(sel));
      return [s.backgroundImage, s.backgroundColor];
    }),
  );
  assert.deepEqual(
    surfaces[0],
    surfaces[1],
    "Finn and Workspace use the exact same background",
  );
  await page.locator(".finance-work-tabs img").evaluateAll((images) =>
    Promise.all(
      images.map((img) => {
        img.loading = "eager";
        return img.decode();
      }),
    ),
  );
  await page
    .locator(".finance-workspace-portrait")
    .evaluate((img) => img.decode());
  assert.equal(
    await page.locator(".finance-workspace-portrait").getAttribute("alt"),
    "Finn",
  );
  await page.locator(".finance-team-pictures img").evaluateAll((images) =>
    Promise.all(
      images.map((img) => {
        img.loading = "eager";
        return img.decode();
      }),
    ),
  );
  assert.equal(
    await page
      .locator(".finance-work-items .finance-team-pictures img")
      .count(),
    2,
    "Only the two recorded participants have portraits",
  );
  assert.equal(
    await page.locator('.finance-work-items img[alt="Finn"]').count(),
    1,
  );
  assert.equal(
    await page.locator('.finance-work-items img[alt="Eli"]').count(),
    1,
  );
  assert.equal(
    await page.locator('.finance-work-items img[alt="Clara"]').count(),
    0,
    "No invented collaborators",
  );
  const ambient = await page
    .locator(".finn-workspace")
    .evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
  assert(ambient.includes("radial-gradient"), "Ambient top edge present");
  const rail = await page.locator(".finance-persistent-column").boundingBox();
  assert(
    rail.height <= 960,
    "Finn and Workspace must fit a compact desktop rail",
  );
  assert.equal(
    await page.locator(".finance-work-items article").count(),
    1,
    "Completed tab shows actual completed tasks only",
  );
  assert.equal(
    await page
      .locator(".finance-work-tabs")
      .evaluate((el) => getComputedStyle(el).display),
    "flex",
    "Professional icon tabs, not cards",
  );
  assert.equal(
    await page.locator(".finance-work-tabs img").count(),
    0,
    "No game artwork in professional tabs",
  );
  assert.equal(
    await page.locator(".finance-work-tabs svg").count(),
    3,
    "Consistent professional icons",
  );
  assert.equal(
    await page.getByRole("button", { name: "Refresh Finn Workspace" }).count(),
    0,
  );
  assert.equal(await page.locator(".finance-ops-footer").count(), 0);
  assert.equal(
    await page.getByRole("tab", { name: "All Activity" }).count(),
    0,
  );
  await page
    .getByRole("button", { name: "View details", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(
    await page.getByRole("dialog").count(),
    0,
    "Escape closes task details",
  );
  await page.screenshot({
    path: path.join(out, "premium-workspace-front-desktop.png"),
    fullPage: true,
  });
  const finn = page.locator(".finance-finn-panel"),
    video = finn.locator("video");
  await video.evaluate((el) => (el.dataset.continuity = "original"));
  await page
    .getByRole("button", { name: "Voice with Finn", exact: true })
    .click();
  const counts = [];
  let transitions = 0;
  for (const [stage, count] of [
    ["My Money", 3],
    ["Needs Attention", 4],
    ["My Future", 2],
  ]) {
    await page.getByRole("button", { name: stage, exact: true }).click();
    counts.push(await page.locator(".finance-story-card").count());
    assert.equal(counts.at(-1), count);
    const ids = await page
      .locator(".finance-story-card")
      .evaluateAll((els) => els.map((el) => el.dataset.story));
    for (const id of ids) {
      await page.locator(`[data-story="${id}"]`).click();
      await page.waitForFunction(
        () =>
          document.querySelector(".finance-cube-scene").dataset
            .transitioning === "false" &&
          document.querySelector('[data-cube-face="stories"]').inert,
      );
      assert.equal(
        await page
          .locator("[data-intelligence-story]")
          .getAttribute("data-intelligence-story"),
        id,
      );
      assert(await page.locator("[data-intelligence-heading]").isVisible());
      await page.getByRole("tab", {name: "Next steps", exact: true}).click();
      assert.equal(
        await page.locator(".finance-primary-metrics article").count(),
        4,
      );
      assert(
        await page
          .getByRole("button", { name: "End voice session", exact: true })
          .isVisible(),
      );
      assert.equal(await video.getAttribute("data-continuity"), "original");
      assert.equal(
        await finn.evaluate((el) => getComputedStyle(el).transform),
        "none",
      );
      await page.getByRole("button", { name: "See my options" }).click();
      await page.locator(".finance-detail-option").first().click();
      assert(await page.getByText(/No payment, payroll run/).isVisible());
      await page
        .getByRole("button", { name: "Back to Stories", exact: true })
        .click();
      await page.waitForFunction(
        () => !document.querySelector('[data-cube-face="stories"]').inert,
      );
      await page.waitForFunction(
        (id) => document.activeElement?.getAttribute("data-story") === id,
        id,
      );
      transitions++;
    }
  }
  await page.getByRole("tab", { name: "Completed", exact: true }).click();
  assert(
    await page
      .getByText("Demo invoice follow-up receipt", { exact: true })
      .isVisible(),
  );
  await page.getByRole("tab", { name: "Active", exact: true }).click();
  assert(
    await page.getByText("Demo bookkeeping run", { exact: true }).isVisible(),
  );
  await page.getByRole("tab", { name: "Needs Attention", exact: true }).click();
  assert(
    await page.getByText("Demo payroll decision", { exact: true }).isVisible(),
  );
  await page.getByRole("button", { name: "View details", exact: true }).click();
  await page
    .getByRole("button", { name: "Review decision", exact: true })
    .click();
  assert.equal(
    await page.locator("html").getAttribute("data-test-route"),
    "/session/authority",
  );
  assert.equal(
    await page
      .getByRole("tab", { name: "Needs Attention", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await page
    .getByRole("button", { name: "Needs Attention", exact: true })
    .click();
  await page.getByRole("button", { name: "Next stories", exact: true }).click();
  await page.locator('[data-story="taxes"]').scrollIntoViewIfNeeded();
  const carousel = await page
    .locator(".finance-story-track")
    .evaluate((el) => el.scrollLeft);
  await page.locator('[data-story="taxes"]').click();
  await page
    .getByRole("button", { name: "Back to Stories", exact: true })
    .click();
  await page.waitForFunction(
    () => !document.querySelector('[data-cube-face="stories"]').inert,
  );
  assert(
    Math.abs(
      (await page
        .locator(".finance-story-track")
        .evaluate((el) => el.scrollLeft)) - carousel,
    ) < 2,
    "Carousel position preserved",
  );
  await page.getByRole("button", { name: "My Future", exact: true }).click();
  await page.locator('[data-story="cushion"]').click();
  await page.getByRole("tab", {name: "Plan", exact: true}).click();
  await page.getByLabel("Reserves you've confirmed ($)").fill("3000");
  await page.getByLabel("Your reserve target ($)").fill("6000");
  await page.getByLabel("Monthly essential spending ($)").fill("1000");
  assert(await page.getByText(/Scenario runway: 3.0 months/).isVisible());
  await page
    .getByRole("button", { name: "Back to Stories", exact: true })
    .click();
  await page.waitForFunction(
    () => !document.querySelector('[data-cube-face="stories"]').inert,
  );
  await page.getByRole("button", { name: "My Money", exact: true }).click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const before = await finn.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      p = el.closest(".finance-workspace-columns").getBoundingClientRect();
    return { x: r.x - p.x, y: r.y - p.y };
  });
  await page.locator('[data-story="money-today"]').click();
  await page.waitForTimeout(180);
  const transform = await page
    .locator(".finance-cube")
    .evaluate((el) => getComputedStyle(el).transform);
  assert(
    transform.startsWith("matrix3d"),
    "Actual intermediate 3D matrix required",
  );
  const angle = await page.locator(".finance-cube").evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return (Math.atan2(m.m13, m.m11) * 180) / Math.PI;
  });
  assert(
    Math.abs(angle) > 1 && Math.abs(angle) < 90,
    "Intermediate cube rotation visible",
  );
  const after = await finn.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      p = el.closest(".finance-workspace-columns").getBoundingClientRect();
    return { x: r.x - p.x, y: r.y - p.y };
  });
  assert(
    Math.abs(before.x - after.x) < 1 && Math.abs(before.y - after.y) < 1,
    "Finn remains stationary",
  );
  await page.waitForFunction(
    () =>
      document.querySelector(".finance-cube-scene").dataset.transitioning ===
      "false",
  );
  await page.locator(".finance-story-office").evaluate((el) => {
    let p = el.parentElement;
    while (p) {
      p.scrollTop = 0;
      p = p.parentElement;
    }
    el.querySelector(".finance-face-scroll").scrollTop = 0;
  });
  await page.screenshot({
    path: path.join(out, "workspace-intelligence-desktop.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Back to Stories", exact: true })
    .click();
  await page.waitForFunction(
    () => !document.querySelector('[data-cube-face="stories"]').inert,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1920, 1536, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(100);
    assert(
      await page.locator(".finance-work-tabs button").evaluateAll((buttons) =>
        buttons.every((button) => {
          const label = button
              .querySelector(".finance-task-tab-name")
              .getBoundingClientRect(),
            count = button
              .querySelector(".finance-task-tab-count")
              .getBoundingClientRect();
          return (
            Math.abs(
              label.y + label.height / 2 - (count.y + count.height / 2),
            ) <= 1 && count.x >= label.right
          );
        }),
      ),
      `Tab counts beside labels at ${width}px`,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Front overflow ${width}`,
    );
    await page.locator('[data-story="money-today"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-cube-face="stories"]').inert,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Back overflow ${width}`,
    );
    assert(
      await page
        .locator(".finance-primary-metrics strong")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 28),
    );
    await page
      .getByRole("button", { name: "Back to Stories", exact: true })
      .click();
    await page.waitForFunction(
      () => !document.querySelector('[data-cube-face="stories"]').inert,
    );
  }
  await page.screenshot({
    path: path.join(out, "workspace-stories-mobile.png"),
    fullPage: true,
  });
  await page.goto(url);
  await page.locator('[data-story="money-today"]').click();
  await page
    .getByRole("button", { name: "Retry Sources", exact: true })
    .waitFor();
  assert(
    await page
      .getByRole("button", { name: "Review Connections", exact: true })
      .isVisible(),
  );
  assert(
    await page
      .getByText("Test activity unavailable", { exact: false })
      .isVisible(),
  );
  await page.setViewportSize({ width: 1536, height: 1000 });
  await page.getByRole("button", { name: "Preview example tasks" }).click();
  await page.locator('html[data-finance-preview-ready="finance-workspace-preview-v1"]').waitFor();
  await page.getByRole("tab", { name: "Active", exact: true }).click();
  assert.equal(await page.locator("html").getAttribute("data-finance-preview-ready-count"), "1");
  await page.goto(url + "?task-preview");
  await page.locator('.finn-workspace[data-mode="preview"]').waitFor();
  await page.setViewportSize({ width: 1536, height: 1800 });
  const metricBoards = [];
  let frontStoryGap = null;
  for (const [stage, count] of [
    ["My Money", 3],
    ["Needs Attention", 4],
    ["My Future", 2],
  ]) {
    await page.getByRole("button", { name: stage, exact: true }).click();
    const frontSpacing = await page.locator(".finance-story-region").evaluate(region => {
      const track = region.querySelector(".finance-story-track");
      const hero = document.querySelector(".finance-stage-hero");
      return {
        gap: region.querySelector(".finance-story-card").getBoundingClientRect().top - hero.getBoundingClientRect().bottom,
        scrollbar: getComputedStyle(track).scrollbarWidth,
      };
    });
    assert.equal(frontSpacing.scrollbar, "none", "Story carousel scrollbar remains invisible");
    assert(frontSpacing.gap >= 45 && frontSpacing.gap <= 50, "Story photos extend upward into the desktop hero gap");
    if(frontStoryGap === null) frontStoryGap = frontSpacing.gap;
    else assert(Math.abs(frontSpacing.gap - frontStoryGap) < 2, "All three stages have equal hero-to-story spacing");
    const ids = await page
      .locator(".finance-story-card")
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.story));
    for (const id of ids) {
      await page.locator(`[data-story="${id}"]`).click();
      await page.waitForFunction(
        () =>
          document.querySelector(".finance-cube-scene").dataset
            .transitioning === "false" &&
          document.querySelector('[data-cube-face="stories"]').inert,
      );
      assert.equal(
        await page
          .locator("[data-metrics-mode]")
          .getAttribute("data-metrics-mode"),
        "preview",
      );
      assert.equal(
        await page.locator(".finance-primary-metrics article").count(),
        4,
      );
      assert(
        !(
          await page.locator(".finance-primary-metrics").textContent()
        ).includes("\u2014"),
        `All ${id} preview metrics populated`,
      );
      assert.equal(
        await page.locator(".finance-board-finn-take").count(),
        0,
        "No Finn explanation card among metrics",
      );
      assert.equal(
        await page
          .locator(".finance-face-scroll")
          .evaluate((el) => getComputedStyle(el).scrollbarWidth),
        "none",
        "Invisible intelligence scroller",
      );
      const size = await page.locator(".finance-cube-scene").boundingBox();
      assert(
        size.height >= 820 && size.height <= 1100,
        `Compact bounded 3D metrics workspace ${id}`,
      );
      assert.equal(
        await page.locator(".finance-chart-headline strong").count(),
        1,
        `Only one ${id} financial chart is mounted`,
      );
      const figure = await page
        .locator(".finance-chart-headline strong")
        .textContent();
      assert(figure !== "\u2014", `Preview chart ${id} populated`);
      await page.locator(".finance-metrics-board img").evaluateAll((images) =>
        Promise.all(
          images.map((img) => {
            img.loading = "eager";
            return img.decode();
          }),
        ),
      );
      if (id === "money-today") {
        await page.getByRole("button", { name: "6M", exact: true }).click();
        assert.equal(
          await page
            .locator('.finance-board-chart-svg [role="button"]')
            .count(),
          6,
          "Interactive period changes actual chart data",
        );
        await page.getByRole("button", { name: "12M", exact: true }).click();
      }
      const appearance = await page.locator(".finance-metrics-board").evaluate(el => {
        const css = getComputedStyle(el);
        const finn = document.querySelector(".finance-finn-panel");
        const material = getComputedStyle(finn).backgroundImage;
        return {
          material,
          cards: [...el.querySelectorAll(".finance-primary-metrics article,.finance-story-switcher,.finance-board-breakdown")].map(card => getComputedStyle(card).backgroundImage),
          icons: [...el.querySelectorAll(".finance-board-metric-label svg")].map(icon => getComputedStyle(icon).color),
          story: css.getPropertyValue("--story-accent").trim(),
          button: css.getPropertyValue("--return-accent").trim(),
          ring: el.querySelector(".finance-board-donut circle[stroke-dasharray]")?.getAttribute("stroke"),
        };
      });
      assert(appearance.cards.every(material => material === appearance.material), "Every metrics surface matches Finn panel material");
      assert.equal(new Set(appearance.icons).size, 1, "All primary metric icons share child story accent");
      const parentColor = {"My Money":"#F5AD28", "Needs Attention":"#FF776D", "My Future":"#21DDB2"}[stage];
      assert.equal(appearance.story.toLowerCase(), parentColor.toLowerCase(), "Every child metrics view inherits parent chapter accent");
      assert.equal(appearance.story, appearance.button, "Return button follows parent theme");
      assert.equal(appearance.ring?.toLowerCase(), appearance.story.toLowerCase(), "Breakdown uses child story palette");
      const returnButton = page.locator(".finance-board-heading .finance-return-stories");
      assert.equal(await returnButton.count(), 1, "Return control is in heading row");
      assert.equal(await returnButton.locator("svg").count(), 0, "Text-only return button");
      assert.equal(await page.locator(".finance-board-period,.finance-board-source-menu").count(), 0, "Removed heading clutter");
      const switcher = page.getByRole("tablist", {name: "Financial story views"});
      await switcher.getByRole("tab", {name: "Details", exact: true}).click();
      assert(await page.locator(".finance-board-items").isVisible(), "Details accessible inside chart surface");
      assert(!(await page.locator(".finance-board-chart").isVisible()), "Chart hidden while details selected");
      if (await switcher.getByRole("tab", {name: "Plan", exact: true}).count()) {
        await switcher.getByRole("tab", {name: "Plan", exact: true}).click();
        assert(await page.locator(".finance-board-planning").isVisible(), "Planning is accessible without stacked cards");
      }
      await switcher.getByRole("tab", {name: "Overview", exact: true}).focus();
      await page.keyboard.press("End");
      assert.equal(await switcher.getByRole("tab", {name: "Next steps", exact: true}).getAttribute("aria-selected"), "true", "Keyboard tab navigation");
      await switcher.getByRole("tab", {name: "Overview", exact: true}).click();
      await page.locator(".finance-story-office").evaluate((el) => {
        let p = el.parentElement;
        while (p) {
          p.scrollTop = 0;
          p = p.parentElement;
        }
        el.querySelector(".finance-face-scroll").scrollTop = 0;
      });
      if (
        [
          "money-today",
          "keeping",
          "get-paid",
          "books-ready",
          "next-move",
        ].includes(id)
      )
        await page.screenshot({
          path: path.join(out, `metrics-${id}-preview.png`),
          fullPage: true,
        });
      metricBoards.push({ id, height: size.height, figure });
      await page
        .getByRole("button", { name: "Back to Stories", exact: true })
        .click();
      await page.waitForFunction(
        () => !document.querySelector('[data-cube-face="stories"]').inert,
      );
    }
  }
  await fs.writeFile(
    path.join(out, "metrics-preview-results.json"),
    JSON.stringify(metricBoards, null, 2),
  );
  await page.setViewportSize({ width: 1536, height: 1000 });

  assert.equal(
    await page
      .locator(".finance-task-preview-badge,.finance-task-preview-notice")
      .count(),
    0,
    "Preview banner removed",
  );
  assert.equal(
    await page.getByRole("button", { name: "Live tasks", exact: true }).count(),
    0,
  );
  assert.equal(
    await page
      .locator(".finance-work-items")
      .evaluate((el) => getComputedStyle(el).scrollbarWidth),
    "none",
    "Scrollbar invisible",
  );
  const scrollable = page.locator(".finance-work-items");
  await scrollable.evaluate((el) => {
    el.scrollTop = 100;
  });
  assert(
    (await scrollable.evaluate((el) => el.scrollTop)) > 0,
    "Task list still scrolls",
  );
  await scrollable.evaluate((el) => {
    el.scrollTop = 0;
  });
  assert.equal(
    await page
      .getByRole("tab", { name: "Completed", exact: true })
      .locator(".finance-task-tab-count")
      .textContent(),
    "5",
  );
  assert.equal(
    await page
      .getByRole("tab", { name: "Active", exact: true })
      .locator(".finance-task-tab-count")
      .textContent(),
    "3",
  );
  assert.equal(
    await page
      .getByRole("tab", { name: "Needs Attention", exact: true })
      .locator(".finance-task-tab-count")
      .textContent(),
    "4",
  );
  assert.equal(await page.locator(".finance-work-items article").count(), 5);
  await page
    .locator(".finance-workspace-portrait")
    .evaluate((img) => img.decode());
  await page.locator(".finance-team-pictures img").evaluateAll((imgs) =>
    Promise.all(
      imgs.map((img) => {
        img.loading = "eager";
        return img.decode();
      }),
    ),
  );
  await page.screenshot({
    path: path.join(out, "task-preview-completed-desktop.png"),
    fullPage: true,
  });
  await page.getByRole("tab", { name: "Active", exact: true }).click();
  assert(
    await page
      .getByText("Checking funding for Friday's payroll", { exact: true })
      .isVisible(),
  );
  await page.screenshot({
    path: path.join(out, "task-preview-active-desktop.png"),
    fullPage: true,
  });
  await page.getByRole("tab", { name: "Needs Attention", exact: true }).click();
  assert(
    await page
      .getByText("Approve the $12,800 Maple Grove invoice", { exact: true })
      .isVisible(),
  );
  await page
    .getByRole("button", { name: "View details", exact: true })
    .first()
    .click();
  const previewDialog = page.getByRole("dialog");
  assert(
    await previewDialog
      .getByText(
        "Read-only preview. Nothing can be sent, approved, paid, or changed here.",
        { exact: true },
      )
      .isVisible(),
  );
  assert.equal(
    await previewDialog.locator(".finance-preview-steps li").count(),
    3,
  );
  assert.equal(
    await previewDialog
      .getByRole("button", { name: "Review decision", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await previewDialog
      .getByRole("button", { name: "Open receipt history", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await previewDialog.locator("a").count(),
    0,
    "No invented external output links",
  );
  await page.screenshot({
    path: path.join(out, "task-preview-decision-details.png"),
    fullPage: true,
  });
  await page.keyboard.press("Escape");

  await page
    .getByRole("button", { name: "View details", exact: true })
    .first()
    .click();
  assert(
    await page
      .getByText("Fictional preview. This work has not been performed.", {
        exact: true,
      })
      .isVisible(),
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Review decision", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Open receipt history", exact: true })
      .count(),
    0,
  );
  assert.equal(await page.locator(".finance-task-dialog a").count(), 0);
  await page
    .getByRole("button", { name: "Close work details", exact: true })
    .click();
  await page.setViewportSize({ width: 390, height: 1000 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Preview mobile does not overflow",
  );
  await page.goto(url);
  await page.locator('.finn-workspace[data-mode="live"]').waitFor();
  assert.equal(
    await page
      .getByText("Approve the $12,800 Maple Grove invoice", { exact: true })
      .count(),
    0,
    "Preview examples never appear in live mode",
  );
  assert.deepEqual(errors, []);
  const result = {
    transitions,
    counts,
    rotation: "intermediate matrix3d and stationary Finn verified",
    voiceContinuity: true,
    activityTabs: 3,
    viewports: [1920, 1536, 1024, 768, 390, 320],
    reducedMotion: true,
    errors,
    scope:
      "Actual production components; explicit demo fixture and isolated router/communication boundaries. Live providers not exercised.",
  };
  await fs.writeFile(
    path.join(out, "workspace-browser-results.json"),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result));
} catch (error) {
  const pages = browser.contexts().flatMap((c) => c.pages());
  if (pages[0]) {
    await pages[0].screenshot({
      path: path.join(out, "workspace-failure.png"),
      fullPage: true,
    });
    console.log(
      await pages[0].evaluate(() =>
        [
          ".finance-cube-scene",
          ".finance-cube",
          ".finance-cube-back",
          ".finance-detail-button.primary",
        ].map((sel) => {
          const el = document.querySelector(sel),
            r = el.getBoundingClientRect(),
            s = getComputedStyle(el);
          return {
            sel,
            rect: { x: r.x, y: r.y, width: r.width, height: r.height },
            transform: s.transform,
            z: s.zIndex,
            hit: document.elementFromPoint(
              r.x + r.width / 2,
              r.y + r.height / 2,
            )?.className,
          };
        }),
      ),
    );
  }
  throw error;
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
