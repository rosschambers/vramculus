import { describe, it, expect } from "vitest";
import { POST } from "./route";

function post(body: unknown): Request {
  return new Request("http://localhost/api/estimate/tokens", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/estimate/tokens", () => {
  it("returns an approximate estimate for a valid request", async () => {
    const res = await POST(post({ modelId: "gemma-4-26b-a4b", quant: "Q4_K_XL", tier: "unified-apu" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.approximate).toBe(true);
    expect(body.tier).toBe("unified-apu");
    expect(body.tokensPerSecond).toBeCloseTo(85.7, 0);
  });

  it("rejects an invalid body", async () => {
    const res = await POST(post({ modelId: "", quant: "Q4_K_XL", tier: "nope" }));
    expect(res.status).toBe(400);
  });

  it("404s an unknown model", async () => {
    const res = await POST(post({ modelId: "does-not-exist", quant: "Q4_K_M", tier: "consumer-gpu" }));
    expect(res.status).toBe(404);
  });
});
