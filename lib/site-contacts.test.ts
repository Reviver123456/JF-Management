import { describe, expect, it } from "vitest";
import { readSiteContacts, syncLegacyContactColumns } from "@/lib/site-contacts";

describe("readSiteContacts", () => {
  it("prefers siteContacts stored in contract details", () => {
    const contacts = readSiteContacts({
      contact: "Legacy",
      department: "Old",
      phone: "01",
      email: "old@example.com",
      contractDetails: {
        siteContacts: [
          { name: "A", department: "IT", phone: "02", email: "a@example.com" },
          { name: "B", department: "HR", phone: "03", email: "b@example.com" }
        ]
      }
    });

    expect(contacts).toHaveLength(2);
    expect(contacts[0]?.name).toBe("A");
  });

  it("falls back to legacy columns when siteContacts is missing", () => {
    const contacts = readSiteContacts({
      contact: "Somchai",
      department: "IT",
      phone: "0812345678",
      email: "som@example.com",
      contractDetails: {}
    });

    expect(contacts).toEqual([
      { name: "Somchai", department: "IT", phone: "0812345678", email: "som@example.com" }
    ]);
  });
});

describe("syncLegacyContactColumns", () => {
  it("mirrors the first contact into legacy site columns", () => {
    expect(
      syncLegacyContactColumns([
        { name: " Primary ", department: " IT ", phone: " 02 ", email: " a@test.com " }
      ])
    ).toEqual({
      contact: "Primary",
      department: "IT",
      phone: "02",
      email: "a@test.com"
    });
  });
});