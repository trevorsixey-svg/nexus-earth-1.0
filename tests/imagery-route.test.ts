import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "../app/api/imagery/texture/route";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("NASA imagery proxy limits", () => {
  it("rejects an oversized upstream image before Sharp decodes it", async () => {
    const oversized = new Response("x", {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(12 * 1024 * 1024 + 1)
      }
    });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(oversized)
      .mockImplementation(async () => new Response("upstream unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload.error).toContain("12 MB image limit");
    expect(fetchMock).toHaveBeenCalledTimes(9);
  });

  it("rejects non-image content types from NASA", async () => {
    const html = new Response("<html>upstream error</html>", {
      status: 200,
      headers: {
        "Content-Type": "text/html",
        "Content-Length": "32"
      }
    });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(html)
      .mockImplementation(async () => new Response("upstream unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload.error).toContain("supported PNG or JPEG");
  });
});
