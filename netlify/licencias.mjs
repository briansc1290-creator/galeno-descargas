/* Licencias de Galeno. Cada código sirve para una computadora.
   La base (almacén de Netlify) guarda: código, cliente, sistema y la huella anónima de la computadora.
   Nunca recibe pacientes ni expedientes. */
import crypto from "node:crypto";

const ABC = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // sin 0/O, 1/I/L ni U: se leen y dictan sin confusión
const azar = (n) => Array.from({ length: n }, () => ABC[crypto.randomInt(ABC.length)]).join("");
export const nuevoCodigo = (so) => `GAL-${so === "mac" ? "M" : "W"}-${azar(4)}-${azar(4)}-${azar(4)}`;
export const limpio = (s) => {
  const t = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = /^GAL([WM])([A-Z0-9]{4})([A-Z0-9]{4})([A-Z0-9]{4})$/.exec(t);
  return m ? `GAL-${m[1]}-${m[2]}-${m[3]}-${m[4]}` : "";
};
const NOMBRE = { win: "Windows", mac: "Mac" };
const ahora = () => new Date().toISOString();
export class Aviso extends Error { constructor(m, estado = 400) { super(m); this.estado = estado; } }

/** Firma el permiso: solo vale en esa computadora y solo Galeno lo puede comprobar. */
export function firmar(lic, llave) {
  const datos = Buffer.from(JSON.stringify({ v: 1, codigo: lic.codigo, cliente: lic.cliente, so: lic.so, equipo: lic.equipo, fecha: lic.activada }));
  const k = crypto.createPrivateKey({ key: Buffer.from(llave, "base64"), format: "der", type: "pkcs8" });
  return `${datos.toString("base64url")}.${crypto.sign(null, datos, k).toString("base64url")}`;
}

const leer = (db, k) => db.get(k, { type: "json", consistency: "strong" });
const claveUso = (l) => `uso/${l.codigo}/${l.vuelta || 0}`;
async function buscar(db, codigo) {
  const l = await leer(db, `lic/${codigo}`);
  if (!l) throw new Aviso("Ese código no existe. Revísalo letra por letra.", 404);
  return l;
}

/** La primera computadora crea la clave de uso, que solo se puede crear una vez: si llegan dos a la vez, gana una.
    Se vuelve a leer antes de firmar, para no confiar en la respuesta de la escritura. */
export async function activar(db, llave, { codigo, equipo, so }) {
  const c = limpio(codigo);
  if (!c) throw new Aviso("El código no está completo. Se ve así: GAL-W-XXXX-XXXX-XXXX.");
  if (!/^[a-f0-9]{32}$/.test(String(equipo)) || !NOMBRE[so]) throw new Aviso("No se pudo identificar esta computadora.");
  const l = await buscar(db, c);
  if (l.cancelada) throw new Aviso("Esta licencia está cancelada. Escribe a soporte.", 403);
  if (l.so !== so) throw new Aviso(`Este código es para ${NOMBRE[l.so]}. En esta computadora usa el de ${NOMBRE[so]}.`, 409);
  await db.setJSON(claveUso(l), { equipo, activada: ahora() }, { onlyIfNew: true });
  const uso = await leer(db, claveUso(l));
  if (!uso) throw new Aviso("No se pudo activar. Intenta de nuevo en un momento.", 503);
  if (uso.equipo !== equipo) throw new Aviso("Este código ya se usó en otra computadora. Cada licencia sirve para una. Si cambiaste de equipo, escribe a soporte.", 409);
  return { permiso: firmar({ ...l, ...uso }, llave), cliente: l.cliente };
}

export async function crear(db, { cliente, win = 1, mac = 1 }) {
  const nombre = String(cliente || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!nombre) throw new Aviso("Escribe el nombre del cliente.");
  const n = (x) => Math.max(0, Math.min(20, Math.trunc(Number(x)) || 0));
  if (n(win) + n(mac) < 1) throw new Aviso("Elige al menos una licencia.");
  const grupo = crypto.randomUUID(), out = [];
  for (const so of [...Array(n(win)).fill("win"), ...Array(n(mac)).fill("mac")]) {
    for (;;) {
      const lic = { codigo: nuevoCodigo(so), cliente: nombre, grupo, so, creada: ahora() };
      const { modified } = await db.setJSON(`lic/${lic.codigo}`, lic, { onlyIfNew: true });
      if (modified) { out.push(lic); break; }
    }
  }
  return out;
}

async function todas(db, prefix) {
  const { blobs } = await db.list({ prefix }), out = {};
  for (let i = 0; i < blobs.length; i += 25) await Promise.all(blobs.slice(i, i + 25).map(async (b) => { out[b.key] = await leer(db, b.key); }));
  return out;
}
export async function listar(db) {
  const [lic, uso] = await Promise.all([todas(db, "lic/"), todas(db, "uso/")]);
  return Object.values(lic).filter(Boolean).map((l) => ({ ...l, activada: uso[claveUso(l)]?.activada, equipo: uso[claveUso(l)]?.equipo?.slice(0, 6) })).sort((a, b) => (a.creada < b.creada ? 1 : -1));
}

/** Libera la licencia para usarla en otra computadora. El uso anterior queda guardado. */
export async function liberar(db, codigo) {
  const l = await buscar(db, limpio(codigo));
  if (await leer(db, claveUso(l))) await db.setJSON(`lic/${l.codigo}`, { ...l, vuelta: (l.vuelta || 0) + 1 });
  return { ok: true };
}
export async function cancelar(db, codigo, si) {
  const l = await buscar(db, limpio(codigo));
  await db.setJSON(`lic/${l.codigo}`, { ...l, cancelada: si ? ahora() : undefined });
  return { ok: true };
}

/* ---------- entrada al panel ---------- */
const h = (s) => crypto.createHash("sha256").update(String(s)).digest();
export async function entrar(db, clave, dada, ip) {
  if (!clave || clave.length < 12) throw new Aviso("Falta configurar ADMIN_CLAVE en Netlify (12 caracteres o más).", 503);
  const k = `intentos/${h(ip).toString("hex").slice(0, 24)}`;
  const x = (await db.get(k, { type: "json", consistency: "strong" })) || { n: 0, t: 0 };
  const vigente = Date.now() - x.t < 15 * 60_000;
  if (vigente && x.n >= 8) throw new Aviso("Demasiados intentos. Espera 15 minutos.", 429);
  if (!crypto.timingSafeEqual(h(clave), h(dada))) {
    await db.setJSON(k, { n: (vigente ? x.n : 0) + 1, t: Date.now() });
    throw new Aviso("La clave no es correcta.", 401);
  }
  if (x.n) await db.delete(k);
}

export const responder = (datos, estado = 200) => new Response(JSON.stringify(datos), { status: estado, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export async function atender(fn) {
  try { return responder(await fn()); } catch (e) {
    if (e instanceof Aviso) return responder({ error: e.message }, e.estado);
    console.error(e);
    return responder({ error: "El servicio no está disponible. Intenta en unos minutos." }, 500);
  }
}
