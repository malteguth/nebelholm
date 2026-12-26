// Nebelholm – Edge Function: verbindet den Spielserver (kern.js) mit Datenbank und Realtime
import "./spiel.js"; // engine.js, regeln.js und bot.js in einer Datei
import { baueServer } from "./kern.js";

const BASIS = Deno.env.get("SUPABASE_URL")!;
const KEY: string = (() => {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (k.default) return k.default;
  } catch { /* älterer Schlüssel */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
})();
const kopf: Record<string, string> = { apikey: KEY, "Content-Type": "application/json" };
if (!KEY.startsWith("sb_")) kopf.Authorization = `Bearer ${KEY}`;

const TAB = `${BASIS}/rest/v1/partien`;
const UEBERSICHT = "id,code,titel,status,wirt,plaetze,opt,rev,dran,zug,sieger,geaendert";
const hole = async (weg: string) => {
  const r = await fetch(`${TAB}?${weg}`, { headers: kopf });
  if (!r.ok) throw new Error(`Datenbank ${r.status} ${await r.text()}`);
  return await r.json();
};
const lager = {
  lies: async (id: string) => (await hole(`id=eq.${id}&select=*`))[0] ?? null,
  perCode: async (code: string) => (await hole(`code=eq.${code}&select=${UEBERSICHT}`))[0] ?? null,
  liste: (h: string) => hole(`plaetze=cs.${encodeURIComponent(JSON.stringify([{ kennung: h }]))}&select=${UEBERSICHT}&order=geaendert.desc&limit=40`),
  neu: async (p: unknown) => {
    const r = await fetch(TAB, { method: "POST", headers: { ...kopf, Prefer: "return=minimal" }, body: JSON.stringify(p) });
    if (r.status === 409) return false;
    if (!r.ok) throw new Error(`Datenbank ${r.status} ${await r.text()}`);
    return true;
  },
  schreibe: async (id: string, felder: Record<string, unknown>, rev: number) => {
    const r = await fetch(`${TAB}?id=eq.${id}&rev=eq.${rev}&select=id`, {
      method: "PATCH", headers: { ...kopf, Prefer: "return=representation" },
      body: JSON.stringify({ ...felder, rev: rev + 1, geaendert: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error(`Datenbank ${r.status} ${await r.text()}`);
    return (await r.json()).length === 1;
  },
  // Kurzlebiges wie Reaktionen: gleiche Standnummer, damit niemand mitten im Zug neu laden muss
  vermerke: async (id: string, felder: Record<string, unknown>, rev: number) => {
    const r = await fetch(`${TAB}?id=eq.${id}&rev=eq.${rev}&select=id`, { method: "PATCH", headers: { ...kopf, Prefer: "return=representation" }, body: JSON.stringify(felder) });
    if (!r.ok) throw new Error(`Datenbank ${r.status} ${await r.text()}`);
    return (await r.json()).length === 1;
  },
  loesche: async (id: string) => { await fetch(`${TAB}?id=eq.${id}`, { method: "DELETE", headers: kopf }); },
  // Partien, die 60 Tage niemand angefasst hat, verschwinden von selbst
  raeume: async () => { await fetch(`${TAB}?geaendert=lt.${new Date(Date.now() - 60 * 864e5).toISOString()}`, { method: "DELETE", headers: kopf }); },
};
const melde = async (id: string, rev: number, ruf = false) => {
  await fetch(`${BASIS}/realtime/v1/api/broadcast`, { method: "POST", headers: kopf, body: JSON.stringify({ messages: [{ topic: `tisch-${id}`, event: "neu", payload: ruf ? { rev, ruf: true } : { rev } }] }) });
};

const behandle = baueServer((globalThis as any).NH, lager, melde);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400" };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (req.method !== "POST") return json({ fehler: { text: "Nur für das Spiel gedacht.", code: "anfrage" } }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > 20000) return json({ fehler: { text: "Die Anfrage ist zu groß.", code: "anfrage" } }, 413);
  let anfrage;
  try { anfrage = await req.json(); } catch { return json({ fehler: { text: "Die Anfrage war nicht lesbar.", code: "anfrage" } }, 400); }
  return json(await behandle(anfrage));
});
