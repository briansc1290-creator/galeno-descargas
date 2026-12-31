const $ = (s) => document.querySelector(s), SO = { win: "Windows", mac: "Mac" };
let clave = "", datos = [];
const pag = () => new URL("../", location.href).href;
async function api(accion, x = {}) {
  let r, d;
  try { r = await fetch("/api/panel", { method: "POST", headers: { "content-type": "application/json", "x-clave": encodeURIComponent(clave) }, body: JSON.stringify({ accion, ...x }) }); d = await r.json(); }
  catch { throw new Error("No se pudo conectar. Revisa tu internet."); }
  if (!r.ok) throw new Error(d.error || "Algo salió mal.");
  return d;
}
const el = (t, txt, c) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (c) e.className = c; return e; };
const boton = (txt, fn, c = "bt c s") => { const b = el("button", txt, c); b.type = "button"; b.addEventListener("click", async () => { b.disabled = true; try { await fn(b); } catch (e) { aviso(e.message); } b.disabled = false; }); return b; };
const dia = (s) => new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const preguntar = (txt, solo) => new Promise((f) => { const d = $("#pregunta"); d.querySelector("p").textContent = txt; const [si, no] = d.querySelectorAll("button"); no.hidden = !!solo; si.textContent = solo ? "Entendido" : "Sí"; const fin = (v) => { d.oncancel = null; d.close(); f(v); }; si.onclick = () => fin(true); no.onclick = () => fin(false); d.oncancel = (e) => { e.preventDefault(); fin(false); }; d.showModal(); });
const aviso = (t) => preguntar(t, true);
const refrescar = async () => { datos = await api("listar"); pintar(); };

function pintar() {
  const q = $("#buscar").value.trim().toLowerCase(), g = new Map();
  for (const l of datos) { if (!g.has(l.grupo)) g.set(l.grupo, []); g.get(l.grupo).push(l); }
  const L = [...g.values()].filter((x) => !q || x.some((l) => (l.cliente + " " + l.codigo).toLowerCase().includes(q)));
  $("#lista").replaceChildren(...(L.length ? L.map(ficha) : [el("p", datos.length ? "No hay resultados." : "Todavía no hay clientes. Crea el primero arriba.")]));
}
function ficha(ls) {
  ls.sort((a, b) => (a.so < b.so ? 1 : -1));
  const c = el("article", null, "tarj cli"), h = el("header"), f = el("div", null, "fila");
  h.append(el("h3", ls[0].cliente)); f.append(boton("Descargar PDF", () => pdf(ls), "bt s"), boton("WhatsApp", () => whats(ls))); h.append(f); c.append(h);
  for (const l of ls) {
    const r = el("div", null, "lic" + (l.cancelada ? " no" : "")), ac = el("div", null, "fila");
    if (l.activada && !l.cancelada) ac.append(boton("Liberar", async () => { if (await preguntar(`¿Liberar ${l.codigo}? Se podrá activar en otra computadora. La anterior seguirá abriendo Galeno, porque trabaja sin internet.`)) { await api("liberar", l); await refrescar(); } }));
    ac.append(l.cancelada ? boton("Reactivar", async () => { await api("reactivar", l); await refrescar(); }) : boton("Cancelar", async () => { if (await preguntar(`¿Cancelar ${l.codigo}? Ya no se podrá activar. Si ya está en uso, esa computadora seguirá funcionando.`)) { await api("cancelar", l); await refrescar(); } }));
    r.append(el("b", SO[l.so]), el("code", l.codigo), el("span", l.cancelada ? "Cancelada" : l.activada ? `En uso desde el ${dia(l.activada)}${l.vuelta ? ` · liberada ${l.vuelta} ${l.vuelta === 1 ? "vez" : "veces"}` : ""}` : "Sin usar"), ac); c.append(r);
  }
  return c;
}
function whats(ls) {
  const t = `Hola, aquí está tu licencia de Galeno para ${ls[0].cliente}.\n\n1. Abre este enlace en tu computadora: ${pag()}\n2. Sigue los pasos y escribe tu código:\n${ls.filter((l) => !l.cancelada).map((l) => `${SO[l.so]}: ${l.codigo}`).join("\n")}\n\nCada código sirve para una computadora. No lo compartas.`;
  window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener");
}
async function simbolo() {
  const i = new Image(); i.src = "../img/icono.svg"; await i.decode(); const c = document.createElement("canvas"); c.width = c.height = 320; c.getContext("2d").drawImage(i, 0, 0, 320, 320); return c.toDataURL("image/png");
}
async function pdf(ls) {
  const d = new jspdf.jsPDF({ unit: "mm", format: "letter" }), az = "#0b4361", v = ls.filter((l) => !l.cancelada), img = await simbolo();
  const POR = 4;
  for (let i = 0; i === 0 || i < v.length; i += POR) {
    if (i) d.addPage();
    d.setFillColor("#e7f0f7").rect(0, 0, 216, 62, "F"); d.addImage(img, "PNG", 20, 18, 18, 18); d.setTextColor(az).setFont("helvetica", "bold").setFontSize(26).text("Galeno", 43, 30.500); d.setFont("helvetica", "normal").setFontSize(11).text("Inteligencia clínica, privada por diseño.", 20, 47);
    d.setTextColor("#465a6b").setFontSize(11).text("Licencia para", 20, 78); d.setTextColor("#0e2233").setFont("helvetica", "bold").setFontSize(20).text(d.splitTextToSize(ls[0].cliente, 176).slice(0, 2), 20, 87);
    let y = 104;
    for (const l of v.slice(i, i + POR)) { d.setDrawColor("#b9ccd9").roundedRect(20, y, 176, 25, 4, 4); d.setFont("helvetica", "bold").setFontSize(12).setTextColor(az).text(SO[l.so], 27, y + 9); d.setFont("helvetica", "normal").setFontSize(10).setTextColor("#465a6b").text("Una computadora", 27, y + 16); d.setFont("courier", "bold").setFontSize(19).setTextColor("#0e2233").text(l.codigo, 189, y + 15, { align: "right" }); y += 30; }
    if (i + POR >= v.length) {
      if (y > 170) { d.addPage(); y = 24; }
      y += 6; d.setFont("helvetica", "bold").setFontSize(14).setTextColor("#0e2233").text("Cómo activarla", 20, y); d.setFont("helvetica", "normal").setFontSize(11.500);
      const p = ["1.  Abre este enlace en la computadora donde usarás Galeno:", pag(), "2.  Descarga Galeno para Windows o Mac y sigue los pasos.", "3.  Escribe el código de esa computadora. Solo entonces necesitas internet."];
      p.forEach((t, n) => { y += n ? 7.500 : 9; if (n === 1) d.setTextColor(az).textWithLink(t, 28, y, { url: t }); else d.setTextColor("#0e2233").text(t, 20, y); });
      y += 12; d.setTextColor("#465a6b").setFontSize(10.500).text(d.splitTextToSize("Cada código activa una sola computadora; no lo compartas. Si cambias de equipo o lo formateas, escríbenos para liberarlo. Tu licencia es personal para el consultorio indicado arriba.", 176), 20, y);
    }
    d.setFontSize(9.500).setTextColor("#465a6b").text("Soporte: WhatsApp 220 126 4208 · nubedigitalmx1@outlook.com", 20, 262).text("Creado por Brian Sánchez Cruz · © 2026 Todos los derechos reservados.", 20, 267);
  }
  d.save(`Licencia-Galeno-${ls[0].cliente.normalize("NFD").replace(/[^\w ]/g, "").trim().replace(/ +/g, "-").slice(0, 40) || "cliente"}.pdf`);
}
$("#entrada").addEventListener("submit", async (e) => {
  e.preventDefault(); const b = e.target.querySelector("button"), er = e.target.querySelector(".err"); clave = $("#clave").value; er.textContent = ""; b.disabled = true;
  try { await refrescar(); $("#clave").value = ""; e.target.hidden = true; $("#panel").hidden = $("#salir").hidden = false; $("#cliente").focus(); } catch (x) { clave = ""; er.textContent = x.message; } b.disabled = false;
});
$("#nueva").addEventListener("submit", async (e) => {
  e.preventDefault(); const b = e.target.querySelector("button"), er = e.target.querySelector(".err"); er.textContent = ""; b.disabled = true;
  try { await api("crear", { cliente: $("#cliente").value, win: +$("#win").value, mac: +$("#mac").value }); $("#cliente").value = ""; $("#win").value = $("#mac").value = 1; $("#buscar").value = ""; await refrescar(); } catch (x) { er.textContent = x.message; } b.disabled = false;
});
$("#buscar").addEventListener("input", pintar);
$("#salir").addEventListener("click", () => location.reload());
