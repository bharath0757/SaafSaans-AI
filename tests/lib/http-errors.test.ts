// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { safeFetch, validateOutboundUrl } from "@/lib/http";

const GOOD_URL = "https://api.open-meteo.com/v1/forecast";
const stubFetch = (impl: () => Promise<unknown>) => vi.stubGlobal("fetch", vi.fn(impl));

afterEach(() => vi.unstubAllGlobals());

describe("validateOutboundUrl", () => {
  it.each([
    ["not a url", 400],
    ["http://api.open-meteo.com/x", 400],
    ["https://evil.example.com/x", 403],
  ])("rejects %s with status %i", (url, status) => {
    expect(() => validateOutboundUrl(url)).toThrowError(expect.objectContaining({ status }));
  });
});

describe("safeFetch", () => {
  it("returns the status and body of an allowlisted request", async () => {
    stubFetch(async () => new Response("ok", { status: 200 }));
    expect(await safeFetch(GOOD_URL)).toEqual({ status: 200, text: "ok" });
  });

  it("passes method, headers and body through for POST requests", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await safeFetch(GOOD_URL, { method: "POST", headers: { "X-Test": "1" }, body: "{}" });
    expect(fetchMock).toHaveBeenCalledWith(
      GOOD_URL,
      expect.objectContaining({ method: "POST", headers: { "X-Test": "1" }, body: "{}" }),
    );
  });

  it("rejects responses larger than the byte limit", async () => {
    stubFetch(async () => new Response("x".repeat(50), { status: 200 }));
    await expect(safeFetch(GOOD_URL, { maxBytes: 10 })).rejects.toMatchObject({ status: 502 });
  });

  it("maps an aborted request to a 504 timeout", async () => {
    stubFetch(async () => {
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    });
    await expect(safeFetch(GOOD_URL)).rejects.toMatchObject({ code: "UPSTREAM", status: 504 });
  });

  it("maps any other network failure to a 502", async () => {
    stubFetch(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(safeFetch(GOOD_URL)).rejects.toMatchObject({ code: "UPSTREAM", status: 502 });
  });

  it("does not call the network for a blocked host", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(safeFetch("https://evil.example.com/")).rejects.toMatchObject({ status: 403 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
