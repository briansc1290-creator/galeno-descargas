import { getStore } from "@netlify/blobs";
import { Aviso, activar, atender } from "../licencias.mjs";

export default (req) => atender(async () => {
  const llave = process.env.LICENCIA_LLAVE;
  if (!llave) throw new Aviso("Falta configurar LICENCIA_LLAVE en Netlify.", 503);
  const b = await req.json().catch(() => ({}));
  return activar(getStore({ name: "licencias", consistency: "strong" }), llave, b);
});
export const config = { path: "/api/activar", method: "POST", rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] } };
