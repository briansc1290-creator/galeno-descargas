import { getStore } from "@netlify/blobs";
import { Aviso, atender, cancelar, crear, entrar, liberar, listar } from "../licencias.mjs";

export default (req, ctx) => atender(async () => {
  const db = getStore({ name: "licencias", consistency: "strong" });
  await entrar(db, process.env.ADMIN_CLAVE, decodeURIComponent(decodeURIComponent(req.headers.get("x-clave") ?? "")), ctx.ip || "?");
  const b = await req.json().catch(() => ({}));
  if (b.accion === "listar") return listar(db);
  if (b.accion === "crear") return crear(db, b);
  if (b.accion === "liberar") return liberar(db, b.codigo);
  if (b.accion === "cancelar") return cancelar(db, b.codigo, true);
  if (b.accion === "reactivar") return cancelar(db, b.codigo, false);
  throw new Aviso("Acción desconocida.");
});
export const config = { path: "/api/panel", method: "POST", rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };
