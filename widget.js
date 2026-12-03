// HF Antenna Planner — embeddable propagation widget.
// Options (URL parameters): theme=auto|light|dark, view=full|compact
"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const params = new URLSearchParams(location.search);
  const pick = (v, allowed, dflt) => (allowed.includes(v) ? v : dflt);
  const theme = pick(params.get("theme"), ["auto", "light", "dark"], "auto");
  const view = pick(params.get("view"), ["full", "compact"], "full");
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.view = view;

  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const ago = (ms) => {
    const m = Math.round(ms / 60000);
    if (m < 60) return m < 1 ? "just now" : `${m} min ago`;
    const h = Math.round(m / 60);
    return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
  };
  const badge = (r) => `<span class="fit fit-${esc(r)}">${esc(r)}</span>`;

  function render(d, offline) {
    if (!d || !d.fetched) {
      $("w-headline").textContent = offline ? "Propagation data is unavailable right now." : "Loading the latest solar data…";
      return;
    }
    const [text, level] = Prop.headline(d);
    $("w-headline").textContent = text;
    $("w-headline").dataset.level = level;

    const age = Date.now() - d.fetched;
    $("w-time").textContent = offline || age > 2 * Prop.REFRESH_MS ? `Updated ${ago(age)}` : `Updated ${clock(d.fetched)}`;

    const g = d.kp ? Prop.geomag(d.kp.kp) : null;
    const stat = (dt, dd, sub) => `<div><dt>${esc(dt)}</dt><dd>${dd}${sub ? `<small>${esc(sub)}</small>` : ""}</dd></div>`;
    $("w-stats").innerHTML = [
      stat("Solar flux", d.flux ? d.flux.sfi : "—", "SFI"),
      stat("Sunspots", d.ssn ? d.ssn.ssn : "—", "Monthly"),
      stat("X-ray", d.xray ? esc(d.xray.cls) : "—", "Flares"),
      stat("Kp", d.kp ? d.kp.kp.toFixed(d.kp.kp % 1 ? 2 : 0) : "—", "0–9 scale"),
      stat("A index", d.kp && Number.isFinite(d.kp.a) ? d.kp.a : "—", "Running"),
      stat("Field", g ? esc(g.label) : "—", "Geomagnetic")
    ].join("");

    if (view === "full" && d.flux && d.kp) {
      const hour = new Date().getHours(), isDay = hour >= 7 && hour < 19;
      $("w-day").classList.toggle("now", isDay);
      $("w-night").classList.toggle("now", !isDay);
      $("w-outlook").innerHTML = Prop.bandOutlook({ sfi: d.flux.sfi, kp: d.kp.kp, xflux: d.xray ? d.xray.flux : 0 })
        .map((r) => `<tr><td>${esc(r.bands)}</td><td>${badge(r.day)}</td><td>${badge(r.night)}</td></tr>`).join("");
    }
  }

  let busy = false;
  async function refresh(force) {
    const cached = Prop.readCache();
    if (cached) render(cached, false);
    if (!force && cached && Date.now() - cached.fetched < Prop.REFRESH_MS) return;
    if (busy) return;
    busy = true;
    try { const { data, fresh } = await Prop.fetchAll(); render(data, !fresh); }
    catch { render(cached, true); }
    finally { busy = false; }
  }

  refresh(false);
  setInterval(() => { if (!document.hidden) refresh(false); }, 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(false); });

  // Anonymous count of widget views (GoatCounter). The embedding page shows up as the referrer.
  if (typeof ANALYTICS_CODE === "string" && ANALYTICS_CODE) {
    window.goatcounter = { no_onload: true };
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://gc.zgo.at/count.js";
    s.dataset.goatcounter = `https://${ANALYTICS_CODE}.goatcounter.com/count`;
    s.onload = () => {
      try { window.goatcounter.count({ path: "/widget/" + view, title: "Widget (" + view + ")" }); } catch { /* ignore */ }
    };
    document.head.appendChild(s);
  }
})();
