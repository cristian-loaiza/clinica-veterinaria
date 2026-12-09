// Reenvía el formulario al webhook de n8n.
// La URL de n8n vive en la variable de entorno N8N_WEBHOOK_BASE (ej: https://xxxx.trycloudflare.com/webhook),
// así no queda escrita en el HTML ni en el repositorio.

const RUTAS = { "cita-veterinaria": "POST", "disponibilidad": "GET", "mis-citas": "POST" };

const json = (statusCode, obj) => ({
  statusCode,
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(obj)
});

exports.handler = async (event) => {
  const ruta = event.path.split("/").pop();
  if (RUTAS[ruta] !== event.httpMethod) {
    return json(404, { ok: false, tipo: "error_servidor", mensaje: "Ruta no encontrada." });
  }

  const base = (process.env.N8N_WEBHOOK_BASE || "").replace(/\/+$/, "");
  if (!base) {
    return json(500, { ok: false, tipo: "error_servidor", mensaje: "El servicio de citas no está configurado. Intenta más tarde." });
  }

  const body = event.httpMethod === "POST"
    ? (event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body)
    : undefined;
  const qs = event.rawQuery ? `?${event.rawQuery}` : "";

  try {
    const res = await fetch(`${base}/${ruta}${qs}`, {
      method: event.httpMethod,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "ngrok-skip-browser-warning": "1"
      },
      body,
      signal: AbortSignal.timeout(9000) // el límite de las funciones gratuitas es ~10 s
    });
    return {
      statusCode: res.status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: await res.text()
    };
  } catch (e) {
    return json(502, {
      ok: false,
      tipo: "error_servidor",
      mensaje: "No pudimos conectar con la clínica en este momento. Inténtalo de nuevo en unos minutos o llámanos."
    });
  }
};
