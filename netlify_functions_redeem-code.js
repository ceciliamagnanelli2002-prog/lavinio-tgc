exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ ok: false, message: "Metodo non consentito" }) };
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, message: "Configurazione server mancante" }) };
  }

  let payload = {};
  try {
    payload = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ ok: false, message: "JSON non valido" }) };
  }

  const code = String(payload.code || "").trim().toUpperCase();
  const clientId = String(payload.client_id || "").trim();
  if (!code || !clientId) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, message: "Codice o ID dispositivo mancante" }) };
  }

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/redeem_promo_code`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ p_code: code, p_client_id: clientId }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { statusCode: 502, body: JSON.stringify({ ok: false, message: "Errore database" }) };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.ok) {
      return {
        statusCode: 200,
        body: JSON.stringify({ ok: false, packs: 0, message: (row && row.message) || "Codice non valido" }),
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ ok: true, packs: Number(row.packs || 1), message: "OK" }),
    };
  } catch {
    return { statusCode: 500, body: JSON.stringify({ ok: false, message: "Errore di rete verso Supabase" }) };
  }
};
