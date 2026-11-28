// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "@/proxy";
import { securityHeaders } from "../config/security-headers";

const request = () => new NextRequest("http://localhost/");

afterEach(() => vi.unstubAllEnvs());

describe("proxy (CSP nonce + security headers)", () => {
  it("sets a nonce-based CSP and forwards the same nonce to the app", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = proxy(request());
    const csp = response.headers.get("Content-Security-Policy") ?? "";
    const nonce = /'nonce-([A-Za-z0-9+/=]+)'/.exec(csp)?.[1];
    expect(nonce).toBeTruthy();
    expect(response.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(csp).not.toContain("unsafe-eval");
  });

  it("uses a different nonce for every request", () => {
    const first = proxy(request()).headers.get("Content-Security-Policy");
    const second = proxy(request()).headers.get("Content-Security-Policy");
    expect(first).not.toBe(second);
  });

  it("allows eval only in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(proxy(request()).headers.get("Content-Security-Policy")).toContain("'unsafe-eval'");
  });

  it("applies every static security header", () => {
    const response = proxy(request());
    for (const header of securityHeaders) {
      expect(response.headers.get(header.key)).toBe(header.value);
    }
  });

  it("skips static assets and prefetches in its matcher", () => {
    const [entry] = config.matcher;
    expect(entry?.source).toContain("_next/static");
    expect(entry?.missing).toHaveLength(2);
  });
});
