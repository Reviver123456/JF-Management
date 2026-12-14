import { describe, expect, it } from "vitest";
import { stripHotFieldsFromWorkDetails } from "@/lib/pm-photo-site-hot";

describe("pm-photo-site-hot", () => {
  it("strips Supabase hot fields and keeps inline dataUrl when present", () => {
    const { details, pathsToDelete, changed } = stripHotFieldsFromWorkDetails({
      photos: {
        device: [{
          id: "p1",
          name: "a.jpg",
          storagePath: "site-a/job-1/device/p1.jpg",
          dataUrl: "data:image/jpeg;base64,abc"
        }]
      }
    });

    expect(changed).toBe(true);
    expect(pathsToDelete).toEqual(["site-a/job-1/device/p1.jpg"]);
    expect(details.photos?.device?.[0]).toEqual({
      id: "p1",
      name: "a.jpg",
      dataUrl: "data:image/jpeg;base64,abc"
    });
  });

  it("drops hot-only photos without inline dataUrl", () => {
    const { details, changed } = stripHotFieldsFromWorkDetails({
      photos: {
        overview: [{
          id: "p2",
          name: "b.jpg",
          storagePath: "site-a/job-1/overview/p2.jpg"
        }]
      }
    });

    expect(changed).toBe(true);
    expect(details.photos?.overview).toEqual([]);
  });
});