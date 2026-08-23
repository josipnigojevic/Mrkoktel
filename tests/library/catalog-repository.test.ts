import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { selectNewestPublishedFormulations } from "../../src/library/catalog-repository";

const candidate = (
  formulationId: string,
  status: "published" | "review" | "superseded",
  updatedAt: string,
  createdAt: string,
  slug = "daiquiri",
) => ({
  formulationId,
  slug,
  status,
  updatedAt: new Date(updatedAt),
  createdAt: new Date(createdAt),
});

describe("catalog formulation selection", () => {
  it("chooses the latest updated published formulation and ignores newer review rows", () => {
    const selected = selectNewestPublishedFormulations([
      candidate("published-old", "published", "2026-08-20T12:00:00Z", "2026-08-20T12:00:00Z"),
      candidate("review-newest", "review", "2026-08-23T12:00:00Z", "2026-08-23T12:00:00Z"),
      candidate("published-new", "published", "2026-08-22T12:00:00Z", "2026-08-19T12:00:00Z"),
    ]);

    expect(selected.map(({ formulationId }) => formulationId)).toEqual(["published-new"]);
  });

  it("uses creation time and then stable ID to break update-time ties", () => {
    const timestamp = "2026-08-23T12:00:00Z";
    const selected = selectNewestPublishedFormulations([
      candidate("b-id", "published", timestamp, "2026-08-22T12:00:00Z"),
      candidate("c-id", "published", timestamp, "2026-08-23T12:00:00Z"),
      candidate("a-id", "published", timestamp, "2026-08-23T12:00:00Z"),
    ]);

    expect(selected.map(({ formulationId }) => formulationId)).toEqual(["a-id"]);
  });

  it("selects independently for each cocktail", () => {
    const selected = selectNewestPublishedFormulations([
      candidate("daiquiri-old", "published", "2026-08-20T12:00:00Z", "2026-08-20T12:00:00Z"),
      candidate("martini-current", "published", "2026-08-21T12:00:00Z", "2026-08-21T12:00:00Z", "dry-martini"),
      candidate("daiquiri-current", "published", "2026-08-22T12:00:00Z", "2026-08-22T12:00:00Z"),
    ]);

    expect(selected.map(({ formulationId }) => formulationId)).toEqual(["daiquiri-current", "martini-current"]);
  });
});
