import { describe, expect, it } from "vitest";
import { parseGoogleMapsShareUrl } from "@/lib/parse-google-maps-url";

describe("parseGoogleMapsShareUrl", () => {
  it("reads place pin coordinates from data parameters", () => {
    expect(
      parseGoogleMapsShareUrl(
        "https://www.google.com/maps/place/Bangkok/@13.7500,100.5000,17z/data=!3d13.756300!4d100.501800"
      )
    ).toEqual({ latitude: 13.7563, longitude: 100.5018 });
  });

  it("reads map center from @lat,lng", () => {
    expect(
      parseGoogleMapsShareUrl("https://www.google.com/maps/@13.756300,100.501800,17z")
    ).toEqual({ latitude: 13.7563, longitude: 100.5018 });
  });

  it("reads coordinates from q=lat,lng", () => {
    expect(
      parseGoogleMapsShareUrl("https://maps.google.com/?q=13.7563,100.5018")
    ).toEqual({ latitude: 13.7563, longitude: 100.5018 });
  });
});