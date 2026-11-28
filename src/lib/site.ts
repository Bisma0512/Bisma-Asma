import { prisma } from "@/lib/prisma";

export const DEFAULT_SITE = {
  storeName: "Bisma & Asma Cosmetics",
  logoUrl: null as string | null,
  facebookUrl: "https://facebook.com/bismaasmacosmetics",
  instagramUrl: "https://instagram.com/bismaasmacosmetics",
  storeAddress: null as string | null,
  storePhone: null as string | null,
  mapLatitude: null as number | null,
  mapLongitude: null as number | null,
};

/** Used for the home-page map until a real location is saved in Admin → Settings. */
export const DEFAULT_MAP = {
  latitude: 31.5204,
  longitude: 74.3587,
  label: "Lahore, Pakistan",
};

export async function getSiteSettings() {
  try {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: "default" },
    });
    if (!settings) return DEFAULT_SITE;
    return {
      storeName: settings.storeName,
      logoUrl: settings.logoUrl,
      facebookUrl: settings.facebookUrl,
      instagramUrl: settings.instagramUrl,
      storeAddress: settings.storeAddress,
      storePhone: settings.storePhone,
      mapLatitude: settings.mapLatitude,
      mapLongitude: settings.mapLongitude,
    };
  } catch {
    return DEFAULT_SITE;
  }
}
