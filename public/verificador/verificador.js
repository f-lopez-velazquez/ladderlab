/* Verificador de entregas: lee los .ladder soltados, los revisa con Identity.audit y pinta el resultado. Todo ocurre en este navegador. */
(() => {
  "use strict";
  const I = window.Identity, $ = (id) => document.getElementById(id);
  const MAX_BYTES = 12 * 1024 * 1024;
  let last = null;

  const text = (tag, content, className) => { const n = document.createElement(tag); n.textContent = content ?? ""; if (className) n.className = className; return n; };
  const fmt = (t) => (t ? new Date(t).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) : "—");
  const STATE = { integra: ["is-ok", "Íntegra"], "editado-fuera": ["is-warn", "Modificado fuera de CodeGO"], alterada: ["is-bad", "Alterada"], "sin-huella": ["is-warn", "Sin huella"] };

  async function readAll(files) {
    return Promise.all([...files].map(async (file) => {
      try {
        if (file.size > MAX_BYTES) throw new Error("El archivo supera 12 MB.");
        return { name: file.name, project: JSON.parse(await file.text()) };
      } catch (e) { return { name: file.name, error: e.message === "El archivo supera 12 MB." ? e.message : "No es un archivo .ladder válido (JSON ilegible)." }; }
    }));
  }

  function render(result) {
    last = result;
    const { rows, pairs } = result;
    $("vf-results").hidden = rows.length === 0;
    const counts = { total: rows.length, bad: 0, warn: 0, ok: 0 };
    for (const r of rows) {
      const worst = r.flags.some((f) => f.level === "bad") ? "bad" : r.flags.some((f) => f.level === "warn") ? "warn" : "ok";
      counts[worst]++;
    }
    const summary = $("vf-summary");
    summary.hidden = false;
    summary.replaceChildren(text("span", `${counts.total} archivo${counts.total === 1 ? "" : "s"}`, "vf-chip"), text("span", `${counts.ok} sin alertas`, "vf-chip is-ok"), text("span", `${counts.warn} con avisos`, "vf-chip is-warn"), text("span", `${counts.bad} con alertas serias`, "vf-chip is-bad"));
    const body = $("vf-table").tBodies[0];
    body.replaceChildren();
    for (const r of rows) {
      const tr = document.createElement("tr");
      const who = document.createElement("td"), practice = document.createElement("td"), state = document.createElement("td"), created = document.createElement("td"), activity = document.createElement("td"), review = document.createElement("td"), flags = document.createElement("td");
      if (r.error || !r.h) {
        who.append(text("strong", r.h?.alumno?.nombre || r.name), text("small", r.name));
        practice.textContent = "—";
        const [cls, label] = STATE[r.error ? "alterada" : "sin-huella"];
        state.append(text("span", r.error ? "Ilegible" : label, `vf-state ${cls}`));
        for (const td of [created, activity, review]) td.textContent = "—";
      } else {
        const { h, s, v } = r, creator = s.equipos[0] || {};
        who.append(text("strong", h.alumno.nombre), text("small", [h.alumno.matricula && `Matrícula ${h.alumno.matricula}`, h.alumno.grupo && `Grupo ${h.alumno.grupo}`, r.name].filter(Boolean).join(" · ")), text("small", `Equipo: ${[creator.declarado, [creator.marca, creator.modelo].filter(Boolean).join(" "), creator.plataforma].filter(Boolean).join(" · ") || "—"}`), text("small", `${creator.navegador || ""}${creator.gpu ? ` · ${String(creator.gpu).split("/").pop().trim()}` : ""}`));
        practice.append(text("span", h.origen.practica ? `P${h.origen.practica}` : { proyecto: "Proyecto", recreativo: "Recreativo", importado: "Importado" }[h.origen.tipo] || "—"), text("small", h.origen.titulo || ""));
        const [cls, label] = STATE[v.estado];
        state.append(text("span", label, `vf-state ${cls}`), text("small", `archivo ${h.archivo.slice(0, 8)}`), text("small", v.firmada ? "firmada digitalmente" : "sin todas las firmas"));
        created.textContent = fmt(h.creado);
        activity.append(text("span", `${Math.round(s.segundos / 60)} min activos`), text("small", `${s.guardados} guardado${s.guardados === 1 ? "" : "s"} · ${s.equipos.length} equipo${s.equipos.length === 1 ? "" : "s"} · ${s.eventos} bloques`), text("small", `interacciones: ${s.act.p + s.act.k} · +${s.mas}/−${s.menos} piezas`), text("small", `última: ${fmt(s.ultima)}`));
        const sup = s.supervisor;
        review.append(text("span", sup.perfecta ? (sup.vigente ? "100 % vigente" : "100 % · programa cambió") : sup.intentos ? "Sin llegar al 100 %" : "Sin revisar", `vf-state ${sup.perfecta ? (sup.vigente ? "is-ok" : "is-warn") : sup.intentos ? "is-warn" : "is-bad"}`), text("small", sup.perfecta ? `${sup.pasos}/${sup.de} pasos · ${sup.sustos} sustos` : sup.intentos ? `${sup.intentos} intento(s) · mejor ${sup.mejorSustos} sustos` : ""));
      }
      const list = document.createElement("ul");
      list.className = "vf-flags";
      for (const f of r.flags) list.append(text("li", f.text, `is-${f.level}`));
      if (!r.flags.length) list.append(text("li", "Sin alertas.", "is-info"));
      flags.append(list);
      tr.append(who, practice, state, created, activity, review, flags);
      body.append(tr);
    }
    const list = $("vf-pairs");
    list.replaceChildren();
    $("vf-pairs-title").hidden = list.hidden = rows.length === 0;
    if (!pairs.length && rows.length) list.append(text("li", "No se encontraron programas parecidos entre personas distintas."));
    for (const p of pairs) {
      const li = document.createElement("li");
      li.className = p.sim >= 0.98 ? "is-bad" : "";
      li.append(text("b", `${Math.round(p.sim * 100)} %`), text("span", `${rows[p.a].h?.alumno?.nombre || rows[p.a].name}  ↔  ${rows[p.b].h?.alumno?.nombre || rows[p.b].name}`), text("small", rows[p.a].h?.origen?.practica ? `Práctica ${rows[p.a].h.origen.practica}` : ""));
      list.append(li);
    }
  }

  async function handle(files) {
    if (!files?.length) return;
    const entries = await readAll(files);
    // Se acumulan entregas de varias soltadas; un archivo repetido por nombre y tamaño no se duplica.
    const merged = [...(last?.entries || []), ...entries].filter((e, i, all) => all.findIndex((x) => x.name === e.name && JSON.stringify(x.project)?.length === JSON.stringify(e.project)?.length) === i);
    const result = await I.audit(merged);
    result.entries = merged;
    render(result);
  }

  function csv() {
    if (!last) return;
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["archivo", "alumno", "matricula", "grupo", "practica", "huella", "firmada", "equipo_declarado", "sistema", "navegador", "creado", "ultima_actividad", "minutos_activos", "guardados", "equipos", "supervisor_100", "supervisor_vigente", "alertas"].join(",")];
    for (const r of last.rows) {
      const h = r.h, s = r.s;
      lines.push([r.name, h?.alumno.nombre, h?.alumno.matricula, h?.alumno.grupo, h?.origen.practica, r.v?.estado || (r.error ? "ilegible" : ""), r.v ? (r.v.firmada ? "sí" : "no") : "", h?.declarado?.equipo, h?.equipo?.plataforma, h?.equipo?.navegador, h?.creado, s?.ultima, s ? Math.round(s.segundos / 60) : "", s?.guardados, s?.equipos.length, s ? (s.supervisor.perfecta ? "sí" : "no") : "", s ? (s.supervisor.vigente ? "sí" : "no") : "", r.flags.map((f) => f.text).join(" | ")].map(q).join(","));
    }
    const url = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `verificacion-entregas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const drop = $("vf-drop"), input = $("vf-input");
  input.addEventListener("change", () => { handle(input.files); input.value = ""; });
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("is-over"); }));
  drop.addEventListener("drop", (e) => handle(e.dataTransfer.files));
  $("vf-csv").onclick = csv;
  $("vf-print").onclick = () => window.print();
  $("vf-clear").onclick = () => { last = null; $("vf-results").hidden = true; $("vf-summary").hidden = true; };
  window.Verificador = { handle, render, get last() { return last; } };
})();
