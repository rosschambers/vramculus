import { describe, it, expect } from "vitest";
import { GET } from "./route";

describe("GET /api/health", () => {
  it("reports ok and the feature flags", async () => {
    const response = GET();
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.features).toEqual({
      hfImport: true,
      hfSearch: true,
      tokenEstimate: true,
      llamaBridge: false,
    });
  });
});
