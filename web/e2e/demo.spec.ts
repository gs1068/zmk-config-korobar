import { expect, type Page, test } from "@playwright/test";

/* 見本を開き、ページの誤りが出ないことを見張る */
async function openDemo(page: Page, part?: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(part ? `?demo&part=${part}` : "?demo");
  await expect(page.getByRole("radiogroup", { name: "つなぎ方" })).toBeVisible();
  return errors;
}

const radio = (page: Page, group: string, name: string | RegExp) =>
  page.getByRole("radiogroup", { name: group }).getByRole("radio", { name });

test("見本が開き、本体の絵が描かれる", async ({ page }) => {
  const errors = await openDemo(page);
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("heading", { name: "置き方" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("玉の速さは接続先ごとに別々に覚える", async ({ page }) => {
  const errors = await openDemo(page, "ball");
  const speed = page.getByRole("slider", { name: "玉の速さ" });
  const shown = page.locator(".slider", { has: speed }).locator("output");

  await expect(radio(page, "どの接続先の設定か", /MacBook/)).toHaveAttribute("aria-checked", "true");
  await expect(shown).toHaveText("100%");

  await radio(page, "どの接続先の設定か", /iPad/).click();
  await speed.focus();
  await page.keyboard.press("ArrowRight");
  await expect(shown).toHaveText("101%");

  await radio(page, "どの接続先の設定か", /MacBook/).click();
  await expect(shown).toHaveText("100%");
  await radio(page, "どの接続先の設定か", /iPad/).click();
  await expect(shown).toHaveText("101%");

  /* キーボードの子機のときは接続先を選ばない */
  await radio(page, "つなぎ方", "キーボードの子機").click();
  await expect(page.getByRole("radiogroup", { name: "どの接続先の設定か" })).toHaveCount(0);
  await expect(shown).toHaveText("100%");
  expect(errors).toEqual([]);
});

test("使う OS を替えると残り、出荷時に戻すと Windows に戻る", async ({ page }) => {
  const errors = await openDemo(page);
  const mac = radio(page, "使う OS", "Mac");
  const win = radio(page, "使う OS", "Windows");
  await expect(win).toHaveAttribute("aria-checked", "true");

  await mac.click();
  await expect(mac).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("コピーなどのショートカットを ⌘ で送ります")).toBeVisible();

  await page.reload();
  await expect(mac).toHaveAttribute("aria-checked", "true");

  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "出荷時に戻す" }).click();
  await expect(win).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

test("置き方を選ぶと残る", async ({ page }) => {
  const errors = await openDemo(page);
  const left = radio(page, "置き方", /横置き・左手/);
  await left.click();
  await expect(left).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(left).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

test("Mac にすると、つまみの「元に戻す・やり直す」も Mac の組み合わせになる", async ({ page }) => {
  const errors = await openDemo(page, "knob");
  const undo = radio(page, "回したときの動き", /元に戻す・やり直す/);
  await undo.click();
  await expect(undo).toContainText("Ctrl+Y");

  await page.goto("?demo");
  await radio(page, "使う OS", "Mac").click();
  await expect(radio(page, "使う OS", "Mac")).toHaveAttribute("aria-checked", "true");

  await expect(page.locator(".save.saving")).toHaveCount(0);
  await page.goto("?demo&part=knob");
  await expect(undo).toHaveAttribute("aria-checked", "true");
  await expect(undo).toContainText("⌘⇧Z");
  expect(errors).toEqual([]);
});
