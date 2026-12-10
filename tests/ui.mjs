import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
async function ready() {
  await page.waitForFunction(
    () =>
      !document.getElementById("save").disabled &&
      document.getElementById("document-title").textContent,
  );
}
async function exported() {
  const wait = page.waitForEvent("download");
  await page.click("#export");
  const d = await wait;
  const doc = JSON.parse(await readFile(await d.path(), "utf8"));
  await ready();
  return doc;
}
async function apply() {
  await page.click("#apply");
  await page.waitForFunction(() => !document.getElementById("editor").open);
  await ready();
}
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:7432");
  await ready();
  const beforeSpaceEdit = await exported();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1050 });
    await page.click("#select-bench");
    await page.fill("#search", "no matching object");
    await page.getByText("No objects match your search. Clear the search to show all objects.", { exact: true }).waitFor();
    assert.equal(await page.locator("#inspector .layer").count(), 0);
    assert.equal(await page.locator("#drawing g.object").count(), beforeSpaceEdit.objects.length);
    await page.locator("#search").focus();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#inspector .layer").count(), beforeSpaceEdit.objects.length);
    assert.equal(await page.getByText("No objects match your search.", { exact: false }).count(), 0);
    assert.match(await page.locator("#select-bench").getAttribute("class"), /selected/);
    assert.deepEqual(await exported(), beforeSpaceEdit);
    await page.locator("#shape-bench").scrollIntoViewIfNeeded();
    const dragBox = await page.locator("#shape-bench").boundingBox();
    await page.mouse.move(dragBox.x + 10, dragBox.y + 10);
    await page.mouse.down();
    await page.mouse.move(dragBox.x + 30, dragBox.y + 25, { steps: 3 });
    assert.notEqual(await page.locator("#shape-bench").getAttribute("transform"), "translate(500 500)");
    await page.locator("#shape-bench").dispatchEvent("pointercancel");
    await page.mouse.up();
    assert.equal(await page.locator("#shape-bench").getAttribute("transform"), "translate(500 500)");
    assert.equal(await page.evaluate(() => document.activeElement.id), "shape-bench");
    assert.equal(await page.locator("#undo").isDisabled(), true);
    await page.keyboard.press("ArrowRight");
    await ready();
    assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 510);
    await page.click("#undo");
    await ready();
    assert.deepEqual(await exported(), beforeSpaceEdit);
    await page.locator("#shape-bench").focus();
    await page.keyboard.press("Enter");
    await page.fill("#field-x", "0");
    await apply();
    const atBoundary = await exported();
    await page.locator("#shape-bench").focus();
    await page.keyboard.press("ArrowLeft");
    await page.locator("#error:not([hidden])").waitFor();
    await ready();
    assert.equal(await page.evaluate(() => document.activeElement.id), "shape-bench");
    assert.equal(await page.locator("#shape-bench").getAttribute("transform"), "translate(0 500)");
    await page.keyboard.press("ArrowRight");
    await ready();
    assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 10);
    await page.click("#undo");
    await ready();
    assert.deepEqual(await exported(), atBoundary);
    await page.click("#undo");
    await ready();
    assert.deepEqual(await exported(), beforeSpaceEdit);
    await page.locator("#shape-bench").focus();
    await page.keyboard.press("Space");
    await page.locator("#editor[open]").waitFor();
    assert.equal(await page.inputValue("#field-name"), beforeSpaceEdit.objects.find((x) => x.id === "bench").name);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#editor").evaluate((x) => x.open), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), "shape-bench");
    assert.deepEqual(await exported(), beforeSpaceEdit);
    await page.locator("#shape-bench").focus();
    await page.keyboard.press("Space");
    await page.fill("#field-x", "520");
    await apply();
    assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 520);
    await page.click("#undo");
    await ready();
    assert.deepEqual(await exported(), beforeSpaceEdit);
    await page.locator("#shape-bench").focus();
    await page.keyboard.press("Enter");
    await apply();
    assert.equal(await page.locator("#undo").isDisabled(), true);
    assert.equal(await page.locator("#redo").isDisabled(), false);
    assert.deepEqual(await exported(), beforeSpaceEdit);
    await page.click("#redo");
    await ready();
    assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 520);
    await page.click("#undo");
    await ready();
  }
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.locator("#shape-bench").focus();
  await page.keyboard.press("ArrowRight");
  await ready();
  assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 510);
  await page.click("#undo");
  await ready();
  assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 500);
  await page.click("#redo");
  await ready();
  await page.click("#select-bench");
  const beforeInvalidAdd = await exported();
  await page.click("#add");
  await page.fill("#field-width", "0");
  await page.click("#apply");
  await page.locator("#dialog-error:not([hidden])").waitFor();
  await page.click("#cancel");
  assert.deepEqual(await exported(), beforeInvalidAdd);
  await page.selectOption("#tool-zoom", "2");
  assert.match(await page.locator("#select-bench").getAttribute("class"), /selected/);
  await page.getByRole("button", { name: "Edit selected", exact: true }).click();
  assert.equal(await page.inputValue("#field-name"), beforeInvalidAdd.objects.find((x) => x.id === "bench").name);
  await page.fill("#field-x", "520");
  await apply();
  assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 520);
  await page.click("#undo");
  await ready();
  assert.deepEqual(await exported(), beforeInvalidAdd);
  await page.selectOption("#tool-zoom", "1");
  await page.locator("#shape-bench").focus();
  await page.keyboard.press("Enter");
  await page.fill("#field-x", "6000");
  await page.click("#apply");
  await page.locator("#dialog-error:not([hidden])").waitFor();
  await page.click("#cancel");
  assert.equal((await exported()).objects.find((x) => x.id === "bench").x, 510);
  const beforeBlank = await exported();
  for (const field of ["x", "clearance"]) {
    await page.locator("#shape-bench").focus();
    await page.keyboard.press("Enter");
    await page.fill("#field-" + field, "");
    await page.click("#apply");
    await page.locator("#dialog-error:not([hidden])").waitFor();
    assert.equal(await page.locator("#editor").evaluate((x) => x.open), true);
    await page.click("#cancel");
    assert.deepEqual(await exported(), beforeBlank);
  }
  await page.locator("#shape-bench").focus();
  await page.keyboard.press("Enter");
  await page.fill("#field-clearance", "0");
  await apply();
  assert.equal((await exported()).objects.find((x) => x.id === "bench").clearance, 0);
  await page.click("#undo");
  await ready();
  assert.deepEqual(await exported(), beforeBlank);
  await page.selectOption("#tool-zoom", "2");
  const box = await page.locator("#shape-bench").boundingBox();
  assert(box);
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 55, box.y + 45, { steps: 5 });
  await page.mouse.up();
  await ready();
  const moved = (await exported()).objects.find((x) => x.id === "bench");
  assert(moved.x > 510 && moved.y > 500);
  await page.selectOption("#tool-zoom", "1");
  const download = page.waitForEvent("download");
  await page.click("#visual-export");
  assert.match(await readFile(await (await download).path(), "utf8"), /<svg/);
  await ready();

  const expected = await exported();
  await page.click("#save");
  await page.waitForFunction(
    () =>
      document.getElementById("status").textContent ===
      "Saved revision 1 locally.",
  );
  await ready();
  const key = await page.inputValue("#library");
  assert(key);
  await page.click("#settings");
  await page.fill("#field-title", "  " + expected.title + "  ");
  await apply();
  assert.equal(await page.locator("#revision").textContent(), "Saved revision 1");
  assert.deepEqual(await exported(), expected);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1050 });
    await page.locator("#new").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => document.getElementById("status").textContent === "Fictional sample ready.",
    );
    await ready();
    assert.equal(await page.inputValue("#library"), "");
    await page.selectOption("#library", key);
    await page.click("#open");
    await page.waitForFunction(
      () => document.getElementById("status").textContent === "Saved document opened.",
    );
    assert.equal(await page.inputValue("#library"), key);
    assert.deepEqual(await exported(), expected);
  }
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.reload();
  await ready();
  await page.selectOption("#library", key);
  await page.click("#open");
  await page.waitForFunction(
    () =>
      document.getElementById("status").textContent ===
      "Saved document opened.",
  );
  assert.deepEqual(await exported(), expected);
  const stale = await page.evaluate(async (key) => {
    const r = await (await fetch("/api/documents/" + key)).json();
    return (
      await fetch("/api/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "Workspace",
        },
        body: JSON.stringify({ ...r, revision: 0 }),
      })
    ).status;
  }, key);
  assert.equal(stale, 409);
  const forbidden = await page.evaluate(
    async () =>
      (
        await fetch("/api/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        })
      ).status,
  );
  assert.equal(forbidden, 403);
  await page.setInputFiles("#import", {
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":99}'),
  });
  await page.locator("#error:not([hidden])").waitFor();
  await ready();
  assert.deepEqual(await exported(), expected);
  const invalidLabel = structuredClone(expected);
  invalidLabel.objects[0].name = "Bench\u0000label";
  await page.setInputFiles("#import", {
    name: "invalid-label.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(invalidLabel)),
  });
  await page.locator("#error:not([hidden])").waitFor();
  await ready();
  assert.match(await page.locator("#error").textContent(), /unsupported characters/);
  assert.deepEqual(await exported(), expected);
  assert.equal(await page.inputValue("#library"), key);
  const validLabel = structuredClone(expected);
  validLabel.objects[0].name = "Café & <work> 工具 🪑";
  await page.setInputFiles("#import", {
    name: "valid-label.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(validLabel)),
  });
  await page.waitForFunction(
    () => document.getElementById("status").textContent ===
      "Document imported. Save to add it to the library.",
  );
  await ready();
  assert.deepEqual(await exported(), validLabel);
  assert.equal(await page.inputValue("#library"), "");
  const labelDownload = page.waitForEvent("download");
  await page.click("#visual-export");
  const labelSvg = await readFile(await (await labelDownload).path(), "utf8");
  const parsedLabel = await page.evaluate((source) => {
    const svg = new DOMParser().parseFromString(source, "image/svg+xml");
    return {
      invalid: !!svg.querySelector("parsererror"),
      name: svg.querySelector("g text")?.textContent,
    };
  }, labelSvg);
  assert.deepEqual(parsedLabel, { invalid: false, name: validLabel.objects[0].name });
  await ready();
  await page.setInputFiles("#import", {
    name: "empty-room.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...expected, objects: [] })),
  });
  await page.getByText("No objects yet. Add an object to start planning.", { exact: true }).waitFor();
  await ready();
  assert.equal(await page.locator("#inspector .layer").count(), 0);
  await page.click("#add");
  await apply();
  assert.equal((await exported()).objects.length, 1);
  assert.equal(await page.getByText("No objects yet.", { exact: false }).count(), 0);
  await page.click("#undo");
  await ready();
  await page.getByText("No objects yet. Add an object to start planning.", { exact: true }).waitFor();
  await page.setInputFiles("#import", "examples/sample.json");
  await page.waitForFunction(
    () =>
      document.getElementById("status").textContent ===
      "Document imported. Save to add it to the library.",
  );
  await ready();
  await page.click("#settings");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#editor").evaluate((x) => x.open), false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "No page-level overflow at narrow width",
  );
  if (process.env.UI_SCREENSHOTS) {
    await mkdir(process.env.UI_SCREENSHOTS, { recursive: true });
    await page.screenshot({
      path: process.env.UI_SCREENSHOTS + "/mobile.png",
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.screenshot({
      path: process.env.UI_SCREENSHOTS + "/desktop.png",
      fullPage: true,
    });
  }
  assert.deepEqual(errors, []);
  console.log(
    "Browser workflows, preservation checks, persistence, imports and responsive layout passed.",
  );
} finally {
  await browser.close();
}
