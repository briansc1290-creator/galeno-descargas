const $$ = (s) => document.querySelectorAll(s), G = window.GALENO;
$$("[data-v]").forEach((x) => (x.textContent = G.version));
$$("[data-archivo]").forEach((a) => {
  if (G.listo) return (a.href = G.base + G.archivos[a.dataset.archivo]);
  a.setAttribute("aria-disabled", "true"); a.textContent += " · muy pronto";
});
const pon = (so) => {
  $$("[data-ver]").forEach((x) => { x.hidden = x.dataset.ver !== so; if (x.hidden) x.querySelector("video")?.pause(); });
  $$("[data-so]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.so === so));
};
$$("[data-so]").forEach((b) => b.addEventListener("click", () => { pon(b.dataset.so); history.replaceState(null, "", "#" + b.dataset.so); }));
const ua = navigator.userAgent, cel = /Android|iPhone|iPad|Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
pon(location.hash === "#mac" || (location.hash !== "#win" && !cel && /Macintosh/.test(ua)) ? "mac" : "win");
if (cel) {
  document.querySelector("#movil").hidden = false;
  document.querySelector("#compartir").addEventListener("click", async () => {
    const d = { title: "Instala Galeno", url: location.origin + location.pathname };
    if (navigator.share) await navigator.share(d).catch(() => {}); else location.href = "https://wa.me/?text=" + encodeURIComponent(d.title + ": " + d.url);
  });
}
