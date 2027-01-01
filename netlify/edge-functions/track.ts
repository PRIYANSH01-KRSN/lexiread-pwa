import type { Config, Context } from "@netlify/edge-functions";

const ALLOWED_EVENTS = new Set([
  "app_open",
  "book_open",
  "meaning_lookup",
  "pacer_start",
  "speed_calibrated",
  "note_saved",
  "theme_change",
  "comic_mode_toggle",
]);

export default async (request: Request, context: Context) => {
  if (request.method !== "POST") {
    return new Response(null, { status: 204 });
  }

  try {
    const body = await request.json();
    const event = typeof body?.event === "string" ? body.event : "";
    if (!ALLOWED_EVENTS.has(event)) {
      return new Response(null, { status: 400 });
    }

    // Strict privacy: never log book titles, words, notes, or user IPs.
    const safeMeta: Record<string, string | number | boolean> = {};
    if (body?.meta && typeof body.meta === "object") {
      for (const [k, v] of Object.entries(body.meta)) {
        if (
          (k === "format" || k === "theme" || k === "device" || k === "mode") &&
          typeof v === "string"
        ) {
          safeMeta[k] = v.slice(0, 24);
        } else if (typeof v === "boolean" || typeof v === "number") {
          safeMeta[k] = v;
        }
      }
    }

    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        event,
        country: context.geo.country?.code ?? "unknown",
        ...safeMeta,
      })
    );
  } catch {
    // Ignore malformed telemetry payloads
  }

  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
};

export const config: Config = {
  path: "/api/track",
};
