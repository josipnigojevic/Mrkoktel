import { describe, expect, it } from "vitest";

import { parseIbaImportCliOptions } from "../../scripts/import-iba";

describe("IBA importer CLI configuration", () => {
  it("uses validated environment defaults", () => {
    const options = parseIbaImportCliOptions([], {
      IBA_REQUEST_DELAY_MS: "750",
      IBA_USER_AGENT: "MrKoktelImporter/0.1 (+https://example.test/contact)",
    });

    expect(options.delayMs).toBe(750);
    expect(options.userAgent).toBe("MrKoktelImporter/0.1 (+https://example.test/contact)");
  });

  it("lets explicit CLI flags override environment values", () => {
    const options = parseIbaImportCliOptions(
      ["--delay-ms", "900", "--user-agent", "MrKoktel-CLI/2.0"],
      {
        IBA_REQUEST_DELAY_MS: "not-an-integer",
        IBA_USER_AGENT: "invalid",
      },
    );

    expect(options.delayMs).toBe(900);
    expect(options.userAgent).toBe("MrKoktel-CLI/2.0");
  });

  it("rejects unsafe or out-of-range environment values", () => {
    expect(() => parseIbaImportCliOptions([], { IBA_REQUEST_DELAY_MS: "249" })).toThrow(
      /IBA_REQUEST_DELAY_MS must be an integer from 250 to 60000/,
    );
    expect(() => parseIbaImportCliOptions([], { IBA_USER_AGENT: "MrKoktel/1\nInjected: true" })).toThrow(
      /IBA_USER_AGENT must be 3 to 256 printable ASCII characters/,
    );
  });
});
