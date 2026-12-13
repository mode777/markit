import { beforeEach, describe, expect, it } from "vitest";
import type { LsEntry } from "@stratofold/client";
import {
  cacheListing,
  clearVdirListings,
  maxCachedListings,
  readCachedListing,
  resetListingCacheForTests,
} from "./listingCache";

const entry = (name: string): LsEntry => ({
  name,
  dir: false,
  size: 1,
  modtime: new Date().toISOString(),
  version: "v1",
});

describe("listing cache", () => {
  beforeEach(async () => {
    await resetListingCacheForTests();
  });

  it("round-trips a folder per vdir", async () => {
    await cacheListing({ vdirId: "vdir-1", path: "Journal", entries: [entry("a.md")] });

    expect((await readCachedListing("vdir-1", "Journal"))?.entries[0].name).toBe(
      "a.md",
    );
    expect(await readCachedListing("vdir-2", "Journal")).toBeNull();
  });

  it("evicts the least recently accessed folder", async () => {
    for (let index = 0; index < maxCachedListings + 1; index += 1) {
      await cacheListing({
        vdirId: "vdir-1",
        path: `folder-${index}`,
        entries: [entry(`${index}.md`)],
      });
      await new Promise((resolve) => setTimeout(resolve, 1));
    }

    expect(await readCachedListing("vdir-1", "folder-0")).toBeNull();
    expect(
      await readCachedListing("vdir-1", `folder-${maxCachedListings}`),
    ).not.toBeNull();
  });

  it("clears only the requested vdir", async () => {
    await cacheListing({ vdirId: "vdir-1", path: "", entries: [entry("a.md")] });
    await cacheListing({ vdirId: "vdir-2", path: "", entries: [entry("b.md")] });

    await clearVdirListings("vdir-1");

    expect(await readCachedListing("vdir-1", "")).toBeNull();
    expect(await readCachedListing("vdir-2", "")).not.toBeNull();
  });
});
