const crypto = require("crypto");

function sha256Hex(text) {
  return crypto.createHash("sha256").update(String(text)).digest("hex");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ ok: false, message: "Metodo non consentito" }) };
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminPinHash = (process.env.ADMIN_PIN_HASH || "").trim().toLowerCase();

  if (!supabaseUrl || !serviceKey || !adminPinHash) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, message: "Variabili Admin non configurate su Netlify" }) };
  }

  let payload = {};
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ ok: false, message: "JSON non valido" }) };
  }

  const pin = String(payload.pin || "").trim();
  if (!pin || sha256Hex(pin) !== adminPinHash) {
    return { statusCode: 401, body: JSON.stringify({ ok: false, message: "PIN Admin non valido" }) };
  }

  const code = String(payload.code || "").trim().toUpperCase();
  const packs = Math.max(1, Math.min(50, parseInt(payload.packs || "1", 10) || 1));
  const maxUses = Math.max(1, Math.min(500, parseInt(payload.max_uses || "20", 10) || 20));

  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, message: "Usa 3-32 caratteri (A-Z, 0-9, -, _)" }) };
  }

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/promo_codes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: "return=representation",
      },
      body: JSON.stringify([{ code, packs, max_uses: maxUses, used_count: 0 }]),
    });

    if (res.status === 409) {
      return { statusCode: 409, body: JSON.stringify({ ok: false, message: "Codice già esistente" }) };
    }
    if (!res.ok) {
      const errText = await res.text();
      return { statusCode: 502, body: JSON.stringify({ ok: false, message: "Errore salvataggio: " + errText.slice(0, 120) }) };
    }

    const rows = await res.json();
    return { statusCode: 200, body: JSON.stringify({ ok: true, code: rows[0] || { code, packs, max_uses: maxUses } }) };
  } catch {
    return { statusCode: 500, body: JSON.stringify({ ok: false, message: "Errore di rete verso Supabase" }) };
  }
};
