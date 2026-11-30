import { prisma } from "@/lib/prisma";

export type ActivityType =
  | "LOGIN"
  | "SIGNUP"
  | "ORDER_PLACED"
  | "REQUEST"
  | "PASSWORD_RESET"
  | "PASSWORD_CHANGED"
  | "SUSPENDED"
  | "ACTIVATED"
  | "PROFILE";

/** Records a customer activity. Never throws — logging must not break a flow. */
export async function logActivity(
  userId: string | null | undefined,
  type: ActivityType,
  message: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
) {
  if (!userId) return;
  try {
    await prisma.userActivity.create({
      data: {
        userId,
        type,
        message,
        ipAddress: meta?.ipAddress ?? null,
        userAgent: meta?.userAgent?.slice(0, 300) ?? null,
      },
    });
  } catch (e) {
    console.error("[activity] could not log", type, e);
  }
}

/** "Chrome on macOS"-style label from a user-agent string. */
export function deviceLabel(ua?: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}
