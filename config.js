// Verbindung zum Online-Speicher (Supabase).
// Beide Werte findest du in Supabase unter: Project Settings → API (bzw. "Data API" / "API Keys").
// Der "anon"/"publishable" Key darf öffentlich sein – deine Daten schützt die Anmeldung
// zusammen mit den Regeln aus supabase.sql. Den "service_role"/"secret" Key NIE hier eintragen.
// Bleiben die Werte leer, speichert die App nur auf dem jeweiligen Gerät.
window.ZT_CONFIG = {
  supabaseUrl: "https://bjdufncuigyxwbfilpwb.supabase.co",
  supabaseKey: "sb_publishable_VvhYnR-ds5QSLcyZvUW5ZA_4N2FJyRF"
};
