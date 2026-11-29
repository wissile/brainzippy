import { expect, test } from "@playwright/test";
import { collectErrors, enterGame, screen, seed } from "./helpers";

/** D-050 smoke: worlds load and request their own journey's theme (one desktop pass; the music map is unit-tested). */
const CASES = [
  { world: "counting-adventure", track: "number-hill-b" }, // Number Hill (maths)
  { world: "feelings-garden", track: "calm-cove" }, // Calm Cove (feelings)
];

test.describe("island music", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "one viewport is enough for a music request"));

  for (const c of CASES) {
    test(`${c.world} plays ${c.track} with sound on and still plays muted`, async ({ page }) => {
      const errors = collectErrors(page);
      const music: { path: string; status: number; type: string }[] = [];
      page.on("response", (r) => {
        const path = new URL(r.url()).pathname;
        if (path.startsWith("/audio/music/")) music.push({ path, status: r.status(), type: r.headers()["content-type"] ?? "" });
      });
      await seed(page, { muted: false, music: true, ageBand: "ages-6-8" });
      await page.goto(`/play/${c.world}`);
      await enterGame(page); // the first tap unlocks audio, then the world asks for its track
      await expect(screen(page)).toBeVisible();
      await expect.poll(() => music.find((m) => m.path === `/audio/music/${c.track}.mp3`), { timeout: 15_000 }).toBeTruthy();
      const hit = music.find((m) => m.path === `/audio/music/${c.track}.mp3`)!;
      expect(hit.status).toBe(200);
      expect(hit.type).toMatch(/^audio\//);
      expect(music.filter((m) => m.status !== 200)).toEqual([]);

      // muted: the same world loads and is playable without any music
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem("bz.v1") ?? "{}");
        localStorage.setItem("bz.v1", JSON.stringify({ ...s, muted: true }));
      });
      await page.reload();
      await enterGame(page);
      await expect(screen(page)).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});
