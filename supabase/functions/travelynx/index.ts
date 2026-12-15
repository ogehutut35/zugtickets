// Supabase Edge Function „travelynx“
// Vermittler für das Ein- und Auschecken bei travelynx.de aus der Zugtickets-App.
// Warum: travelynx erlaubt diese Anfragen nicht direkt aus dem Browser (CORS).
//
// Sicherheit:
// - Antwortet nur angemeldeten Nutzern dieses Supabase-Projekts (Anmeldung wird unten geprüft,
//   deshalb darf „Verify JWT“ in den Einstellungen der Funktion ausgeschaltet sein).
// - Spricht ausschließlich mit https://travelynx.de/api/v1/travel.
// - Erlaubt nur die Aktionen checkin, checkout und undo.
// - Speichert nichts und schreibt keine Inhalte (Token, Bahnhöfe) ins Protokoll.

const ALLOWED_ORIGINS = ["https://ogehutut35.github.io"];
const TRAVELYNX = "https://travelynx.de/api/v1/travel";

function cors(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function reply(origin: string | null, status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : undefined);

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, 405, { success: false, error: "Nur POST erlaubt." });

  // 1. Nur angemeldete Nutzer dieses Projekts
  const auth = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL");
  const key = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!auth.startsWith("Bearer ") || !url) return reply(origin, 401, { success: false, error: "Nicht angemeldet." });
  const who = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: auth, apikey: key } });
  if (!who.ok) return reply(origin, 401, { success: false, error: "Nicht angemeldet." });

  // 2. Anfrage prüfen
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(origin, 400, { success: false, error: "Ungültige Anfrage." }); }
  const action = b.action;
  const token = str(b.token, 80);
  if (!["checkin", "checkout", "undo"].includes(action as string)) return reply(origin, 400, { success: false, error: "Unbekannte Aktion." });
  if (!token || !/^\d+-[0-9a-f-]{36}$/i.test(token)) return reply(origin, 400, { success: false, error: "Travel-Token fehlt oder ist ungültig." });

  const out: Record<string, unknown> = { token, action };
  if (action === "checkin") {
    const t = (b.train ?? {}) as Record<string, unknown>;
    const type = str(t.type, 10), no = str(t.no, 10), from = str(b.fromStation);
    if (!type || !no || !from) return reply(origin, 400, { success: false, error: "Zug oder Startbahnhof fehlt." });
    out.train = { type, no };
    out.fromStation = from;
    const to = str(b.toStation);
    if (to) out.toStation = to;
  } else if (action === "checkout") {
    const to = str(b.toStation);
    if (!to) return reply(origin, 400, { success: false, error: "Zielbahnhof fehlt." });
    out.toStation = to;
    out.force = b.force === true;
  }

  // 3. An travelynx weiterreichen und Antwort zurückgeben
  try {
    const r = await fetch(TRAVELYNX, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(out),
    });
    const j = await r.json().catch(() => ({ success: false, error: `travelynx antwortet nicht (${r.status}).` }));
    return reply(origin, 200, j);
  } catch {
    return reply(origin, 200, { success: false, error: "travelynx ist gerade nicht erreichbar." });
  }
});
