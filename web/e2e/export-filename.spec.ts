import { test, expect, type Page } from "@playwright/test";
import { gotoApp, setEditor, waitForRerender } from "./helpers";

// `$export_filename` is evaluated by the engine, so these cover the whole path:
// script → wasm → render response → the name of the downloaded file.

/** Click `button` and return the name the browser would save the file under. */
async function downloadName(page: Page, click: () => Promise<void>) {
  const download = page.waitForEvent("download");
  await click();
  return (await download).suggestedFilename();
}

const exportModel = (page: Page) => () =>
  page.locator('[data-cmd="export"]').click();

test("a script names its export, and parameters feed into it", async ({
  page,
}) => {
  await gotoApp(page);
  await setEditor(
    page,
    'w = 20;\n$export_filename = str("box_", w, "mm");\ncube(w);\n',
  );
  const width = page.locator('.param-row[title="w"] input');
  await expect(width).toHaveValue("20");
  // The cube only exists once the last line is in, so its size marks the render
  // that also carries the name.
  await expect(page.locator(".status-meta")).toContainText("20 × 20 × 20 mm");

  expect(await downloadName(page, exportModel(page))).toBe("box_20mm.stl");

  // The special variable steers the file, it isn't a parameter itself.
  await expect(page.locator(".param-row")).toHaveCount(1);

  await waitForRerender(page, () => width.fill("35"));
  expect(await downloadName(page, exportModel(page))).toBe("box_35mm.stl");

  // Other formats and the PNG capture share the name.
  const more = page.getByTitle("Export format, PNG, and animation frames");
  await more.click();
  expect(
    await downloadName(page, () =>
      page.getByRole("menuitem", { name: "Export 3MF" }).click(),
    ),
  ).toBe("box_35mm.3mf");
  if ((await more.getAttribute("aria-expanded")) !== "true") await more.click();
  expect(
    await downloadName(page, () =>
      page.getByRole("menuitem", { name: "PNG (screenshot)" }).click(),
    ),
  ).toBe("box_35mm.png");
});

test("a frames zip is named after the model on screen, not its last frame", async ({
  page,
}) => {
  await gotoApp(page);
  await setEditor(
    page,
    '$export_filename = str("turn_", $t);\nrotate($t * 90) cube(7);\n',
  );
  await expect(page.locator(".status-meta")).toContainText("7 × 7 × 7 mm");

  await page.getByTitle("Export format, PNG, and animation frames").click();
  expect(
    await downloadName(page, () =>
      page.getByRole("menuitem", { name: "Frames (zip)" }).click(),
    ),
  ).toBe("turn_0.zip");
});

test("without the variable the default name stays", async ({ page }) => {
  await gotoApp(page);
  expect(await downloadName(page, exportModel(page))).toBe("openrscad.stl");
});
