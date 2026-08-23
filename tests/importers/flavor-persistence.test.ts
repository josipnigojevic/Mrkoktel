import { afterEach, describe, expect, it, vi } from "vitest";

import { orderUuidEndpointIds } from "../../src/importers/flavor-persistence";

describe("Flavor pair persistence endpoint ordering", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("orders canonical UUIDs by locale-independent ASCII/code-point order", () => {
    const lower = "09ffffff-ffff-4fff-8fff-ffffffffffff";
    const upper = "0a000000-0000-4000-8000-000000000000";

    expect(orderUuidEndpointIds(upper, lower)).toEqual([lower, upper]);
    expect(orderUuidEndpointIds(lower, upper)).toEqual([lower, upper]);
  });

  it("does not consult locale collation", () => {
    vi.spyOn(String.prototype, "localeCompare").mockImplementation(() => {
      throw new Error("locale collation must not be used for UUID ordering");
    });

    expect(
      orderUuidEndpointIds(
        "ffffffff-ffff-4fff-8fff-ffffffffffff",
        "10000000-0000-4000-8000-000000000000",
      ),
    ).toEqual([
      "10000000-0000-4000-8000-000000000000",
      "ffffffff-ffff-4fff-8fff-ffffffffffff",
    ]);
  });
});
