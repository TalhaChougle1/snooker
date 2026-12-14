import { describe, expect, it } from "vitest";
import { signQrToken, verifyQrToken, hashQrToken, isValidQrTokenShape, resetPublicQrRateLimit, checkPublicQrRateLimit } from "../../lib/qr";

describe("table QR security", () => {
  it("creates signed non-guessable tokens and verifies them", () => {
    const first = signQrToken("table-bhayandar-s1");
    const second = signQrToken("table-bhayandar-s1");
    expect(first.token).not.toBe(second.token);
    expect(verifyQrToken(first.token)?.tableId).toBe("table-bhayandar-s1");
    expect(hashQrToken(first.token)).not.toBe(hashQrToken(second.token));
  });

  it("rejects tampered or malformed tokens", () => {
    const signed = signQrToken("table-bhayandar-s1");
    expect(verifyQrToken(`${signed.token}tampered`)).toBeNull();
    expect(verifyQrToken("not-a-signed-token")).toBeNull();
    expect(isValidQrTokenShape("bad")).toBe(false);
  });

  it("rate limits public QR actions", () => {
    resetPublicQrRateLimit("unit-test");
    expect(checkPublicQrRateLimit("unit-test", 2)).toBe(true);
    expect(checkPublicQrRateLimit("unit-test", 2)).toBe(true);
    expect(checkPublicQrRateLimit("unit-test", 2)).toBe(false);
  });
});
