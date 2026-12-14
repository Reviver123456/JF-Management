import { describe, expect, it } from "vitest";
import { getRegionForProvince, resolveRegionForProvince } from "./thai-province-region";

describe("thai-province-region", () => {
  it("maps Bangkok metro to กทม.", () => {
    expect(getRegionForProvince("กรุงเทพมหานคร")).toBe("กทม.");
    expect(getRegionForProvince("นนทบุรี")).toBe("กทม.");
  });

  it("maps other macro regions", () => {
    expect(getRegionForProvince("เชียงใหม่")).toBe("ภาคเหนือ");
    expect(getRegionForProvince("ขอนแก่น")).toBe("ภาคอีสาน");
    expect(getRegionForProvince("ชลบุรี")).toBe("ภาคตะวันออก");
    expect(getRegionForProvince("ภูเก็ต")).toBe("ภาคใต้");
  });

  it("prefers catalog region labels when synonyms match", () => {
    expect(resolveRegionForProvince("ขอนแก่น", ["ภาคตะวันออกเฉียงเหนือ"])).toBe("ภาคตะวันออกเฉียงเหนือ");
  });
});