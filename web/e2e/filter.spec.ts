import { test, expect } from "@playwright/test";
import { gotoApp, setEditor, waitForRender } from "./helpers";

// The dock's filter field narrows the customizer parameters and the Objects
// list together, without touching values or the render.
test("filters parameters and objects, then restores both", async ({ page }) => {
  await gotoApp(page);
  await setEditor(
    page,
    "wall = 5;\nlid = 2;\ncube(wall);\ntranslate([20, 0, 0]) sphere(lid);\n",
  );
  const rows = page.locator(".param-row");
  const objects = page.locator(".objects-row");
  await expect(rows).toHaveCount(2);
  await expect(objects).toHaveCount(2);

  const filter = page.getByRole("searchbox", {
    name: "Filter parameters and objects",
  });
  await filter.fill("LID");
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute("title", "lid");
  await expect(objects).toHaveCount(1);
  await expect(objects).toContainText("sphere");
  // The section heads say how much is hidden.
  await expect(page.locator(".dock-section-count")).toHaveText([
    "1 / 2",
    "1 / 2",
  ]);

  await filter.fill("nothing-is-called-this");
  await expect(rows).toHaveCount(0);
  await expect(objects).toHaveCount(0);
  await expect(page.locator(".params-empty")).toContainText("No parameters");
  await expect(page.locator(".objects-empty")).toContainText("No objects");
  // The preset toolbar belongs to the whole set, so it stays.
  await expect(page.locator(".params-presets")).toBeVisible();

  await page.getByRole("button", { name: "Clear filter" }).click();
  await expect(filter).toBeFocused();
  await expect(rows).toHaveCount(2);
  await expect(objects).toHaveCount(2);
  await expect(page.locator(".dock-section-count")).toHaveCount(0);
});

test("Escape clears the filter before it un-isolates", async ({ page }) => {
  await gotoApp(page);
  await page.locator(".objects-row").first().click();
  await expect(page.locator(".objects-isolated")).toBeVisible();

  const filter = page.getByRole("searchbox", {
    name: "Filter parameters and objects",
  });
  await filter.fill("rounded");
  await filter.press("Escape");
  await expect(filter).toHaveValue("");
  await expect(page.locator(".objects-isolated")).toBeVisible();

  await filter.press("Escape");
  await expect(page.locator(".objects-isolated")).toHaveCount(0);
});

test("a filtered parameter still drives the model", async ({ page }) => {
  await gotoApp(page);
  await page.locator(".examples-select").selectOption({ label: "Rounded box" });
  await waitForRender(page);
  const rows = page.locator(".param-row");
  const name = await rows.last().getAttribute("title");
  await page
    .getByRole("searchbox", { name: "Filter parameters and objects" })
    .fill(name!);
  await expect(rows.first()).toHaveAttribute("title", name!);

  const model = page.locator(".model-panel");
  const before = await model.innerText();
  const slider = rows.first().locator('input[type="range"]');
  await slider.focus();
  await slider.press("Home");
  await expect(model).not.toHaveText(before);
});
