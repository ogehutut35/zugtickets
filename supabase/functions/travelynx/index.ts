// Supabase Edge Function „travelynx“
// Vermittler für das Ein- und Auschecken bei travelynx.de und das Eintragen gefahrener Fahrten
// (Import) aus der Zugtickets-App.
// Warum: travelynx erlaubt diese Anfragen nicht direkt aus dem Browser (CORS).
//
// Sicherheit:
// - Antwortet nur angemeldeten Nutzern dieses Supabase-Projekts (Anmeldung wird unten geprüft,
//   deshalb darf „Verify JWT“ in den Einstellungen der Funktion ausgeschaltet sein).
// - Spricht ausschließlich mit https://travelynx.de/api/v1/travel und /api/v1/import.
// - Erlaubt nur die Aktionen checkin, checkout, undo und import.
// - Speichert nichts und schreibt keine Inhalte (Token, Bahnhöfe) ins Protokoll.

// Adressen, unter denen die App läuft (Cloudflare; GitHub Pages nur noch für den Umzug)
const ALLOWED_ORIGINS = ["https://zugtickets.tisoschi.workers.dev", "https://ogehutut35.github.io"];
const TRAVELYNX = "https://travelynx.de/api/v1/travel";
const TRAVELYNX_IMPORT = "https://travelynx.de/api/v1/import";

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
// Zeitpunkt in Sekunden seit 1970, nur plausible Werte (2001 bis 2096)
const ts = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 1e9 && v < 4e9 ? v : undefined);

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
  if (!["checkin", "checkout", "undo", "import"].includes(action as string)) return reply(origin, 400, { success: false, error: "Unbekannte Aktion." });
  if (!token || !/^\d+-[0-9a-f-]{36}$/i.test(token)) return reply(origin, 400, { success: false, error: "Token fehlt oder ist ungültig." });

  let target = TRAVELYNX;
  let out: Record<string, unknown> = { token, action };
  if (action === "import") {
    // Gefahrene Fahrt nachträglich eintragen (Import-Token)
    const t = (b.train ?? {}) as Record<string, unknown>;
    const f = (b.fromStation ?? {}) as Record<string, unknown>;
    const z = (b.toStation ?? {}) as Record<string, unknown>;
    const type = str(t.type, 10), no = str(t.no, 10);
    const fromName = str(f.name), toName = str(z.name), dep = ts(f.scheduledTime), arr = ts(z.scheduledTime);
    if (!type || !no || !fromName || !toName || !dep || !arr) return reply(origin, 400, { success: false, error: "Zug, Bahnhöfe oder Zeiten fehlen." });
    const from: Record<string, unknown> = { name: fromName, scheduledTime: dep };
    const to: Record<string, unknown> = { name: toName, scheduledTime: arr };
    if (ts(f.realTime)) from.realTime = f.realTime;
    if (ts(z.realTime)) to.realTime = z.realTime;
    out = { token, train: { type, no }, fromStation: from, toStation: to };
    target = TRAVELYNX_IMPORT;
  } else if (action === "checkin") {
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
    const r = await fetch(target, {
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
