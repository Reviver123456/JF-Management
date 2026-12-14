import { THAI_PROVINCES } from "@/lib/thai-provinces";

export const THAI_SITE_REGIONS = [
  "กทม.",
  "ภาคเหนือ",
  "ภาคกลาง",
  "ภาคตะวันออก",
  "ภาคตะวันตก",
  "ภาคอีสาน",
  "ภาคใต้"
] as const;

export type ThaiSiteRegion = (typeof THAI_SITE_REGIONS)[number];

const BANGKOK_METRO = new Set([
  "กรุงเทพมหานคร",
  "นนทบุรี",
  "ปทุมธานี",
  "สมุทรปราการ",
  "นครปฐม",
  "สมุทรสาคร",
  "สมุทรสงคราม"
]);

const NORTH = new Set([
  "เชียงราย",
  "เชียงใหม่",
  "น่าน",
  "พะเยา",
  "แพร่",
  "แม่ฮ่องสอน",
  "ลำปาง",
  "ลำพูน",
  "อุตรดิตถ์",
  "ตาก",
  "พิษณุโลก",
  "สุโขทัย",
  "พิจิตร",
  "กำแพงเพชร",
  "นครสวรรค์",
  "อุทัยธานี",
  "เพชรบูรณ์"
]);

const CENTRAL = new Set([
  "อ่างทอง",
  "ชัยนาท",
  "พระนครศรีอยุธยา",
  "ลพบุรี",
  "นครนายก",
  "สระบุรี",
  "สิงห์บุรี",
  "สุพรรณบุรี"
]);

const EAST = new Set([
  "ฉะเชิงเทรา",
  "ชลบุรี",
  "ระยอง",
  "จันทบุรี",
  "ตราด",
  "ปราจีนบุรี",
  "สระแก้ว"
]);

const WEST = new Set([
  "กาญจนบุรี",
  "ราชบุรี",
  "เพชรบุรี",
  "ประจวบคีรีขันธ์"
]);

const NORTHEAST = new Set([
  "กาฬสินธุ์",
  "ขอนแก่น",
  "ชัยภูมิ",
  "นครพนม",
  "นครราชสีมา",
  "บึงกาฬ",
  "บุรีรัมย์",
  "มหาสารคาม",
  "มุกดาหาร",
  "ยโสธร",
  "ร้อยเอ็ด",
  "เลย",
  "ศรีสะเกษ",
  "สกลนคร",
  "สุรินทร์",
  "หนองคาย",
  "หนองบัวลำภู",
  "อำนาจเจริญ",
  "อุดรธานี",
  "อุบลราชธานี"
]);

const SOUTH = new Set([
  "กระบี่",
  "ชุมพร",
  "ตรัง",
  "นครศรีธรรมราช",
  "นราธิวาส",
  "ปัตตานี",
  "พังงา",
  "พัทลุง",
  "ภูเก็ต",
  "ยะลา",
  "ระนอง",
  "สตูล",
  "สงขลา",
  "สุราษฎร์ธานี"
]);

function regionBucketForProvince(province: string): ThaiSiteRegion | "" {
  const trimmed = province.trim();

  if (!trimmed) {
    return "";
  }

  if (BANGKOK_METRO.has(trimmed)) {
    return "กทม.";
  }

  if (NORTH.has(trimmed)) {
    return "ภาคเหนือ";
  }

  if (NORTHEAST.has(trimmed)) {
    return "ภาคอีสาน";
  }

  if (CENTRAL.has(trimmed)) {
    return "ภาคกลาง";
  }

  if (EAST.has(trimmed)) {
    return "ภาคตะวันออก";
  }

  if (WEST.has(trimmed)) {
    return "ภาคตะวันตก";
  }

  if (SOUTH.has(trimmed)) {
    return "ภาคใต้";
  }

  return "";
}

const REGION_SYNONYMS: Partial<Record<ThaiSiteRegion, string[]>> = {
  "กทม.": ["กทม", "กรุงเทพและปริมณฑล", "ปริมณฑล"],
  "ภาคอีสาน": ["ภาคตะวันออกเฉียงเหนือ", "ตะวันออกเฉียงเหนือ", "อีสาน", "ภาคตะวันออกเฉียงเหนือ (อีสาน)"],
  "ภาคเหนือ": ["เหนือ"],
  "ภาคกลาง": ["กลาง"],
  "ภาคตะวันออก": ["ตะวันออก", "ภาคตะวันออก (อีสาน)"],
  "ภาคตะวันตก": ["ตะวันตก"],
  "ภาคใต้": ["ใต้"]
};

function normalizeRegionLabel(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

export function getRegionForProvince(province: string) {
  return regionBucketForProvince(province);
}

export function matchRegionToCatalog(canonicalRegion: string, catalogRegions: string[] = []) {
  const trimmed = canonicalRegion.trim();

  if (!trimmed) {
    return "";
  }

  if (catalogRegions.includes(trimmed)) {
    return trimmed;
  }

  const normalizedTarget = normalizeRegionLabel(trimmed);
  const catalogMatch = catalogRegions.find((region) => normalizeRegionLabel(region) === normalizedTarget);

  if (catalogMatch) {
    return catalogMatch;
  }

  const synonyms = REGION_SYNONYMS[trimmed as ThaiSiteRegion] ?? [];

  for (const synonym of synonyms) {
    const match = catalogRegions.find((region) => normalizeRegionLabel(region) === normalizeRegionLabel(synonym));

    if (match) {
      return match;
    }
  }

  return trimmed;
}

export function resolveRegionForProvince(province: string, catalogRegions: string[] = []) {
  const canonical = getRegionForProvince(province);

  if (!canonical) {
    return "";
  }

  return matchRegionToCatalog(canonical, catalogRegions);
}

export function mergeRegionOptions(catalogRegions: string[] = []) {
  const merged = new Set<string>([...THAI_SITE_REGIONS, ...catalogRegions].filter(Boolean));
  return Array.from(merged).sort((left, right) => left.localeCompare(right, "th"));
}

// Sanity: every official province should map to a region.
if (process.env.NODE_ENV !== "production") {
  const unmapped = THAI_PROVINCES.filter((province) => !getRegionForProvince(province));

  if (unmapped.length > 0) {
    console.warn("[thai-province-region] Unmapped provinces:", unmapped.join(", "));
  }
}