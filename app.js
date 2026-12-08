/* Fichas de revisão PAS 2 — Ideia Física.
   Menu → escolha do modo (gabarito ao final ou em cada resposta) → ficha → resultado em escore bruto do PAS.
   Pontuação igual à da calculadora do PAS: A +1/−1, B 2/0, C 2/−0,667, D 0 a 3 (autoavaliado pela rubrica). */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const app = $("#app");
  const VAL = { A: [1, -1], B: [2, 0], C: [2, -0.667] };
  const MAXT = { A: 1, B: 2, C: 2, D: 3 };
  const NOMES = { A: "Tipo A (certo/errado)", B: "Tipo B (numérico)", C: "Tipo C (múltipla escolha)", D: "Tipo D (discursivo)" };
  const fmt = (x, d = 3) => {
    const s = (Math.round(x * 1000) / 1000).toFixed(d).replace(".", ",");
    return d === 3 ? s.replace(/,?0+$/, "") || "0" : s;
  };
  const nF = x => (x.numero.match(/(\d+)\s*$/) || [, ""])[1];
  let CAT = null; const CACHE = {};
  let filtroDisc = "Todas", busca = "";

  /* ---------------- estado (localStorage) ---------------- */
  const chave = id => "ifpas2:" + id;
  function ler(id) { try { return JSON.parse(localStorage.getItem(chave(id))) || null } catch (e) { return null } }
  function gravar(id, S) { try { localStorage.setItem(chave(id), JSON.stringify(S)) } catch (e) {} }
  const novo = modo => ({ modo, r: {}, conf: {}, d: {}, txt: {}, fim: false, ini: Date.now() });

  /* ---------------- dados ---------------- */
  async function catalogo() { if (!CAT) CAT = await (await fetch("data/index.json")).json(); return CAT }
  async function ficha(id) { if (!CACHE[id]) CACHE[id] = await (await fetch("data/" + id + ".json")).json(); return CACHE[id] }
  const lemDe = (F, S) => (S && S.lem) || (F.lem && F.lem.length ? F.lem[0] : null);
  const daLem = (F, S) => it => !it.lem || it.lem === lemDe(F, S);
  const itensDe = (F, S) => F.blocos.flatMap(b => b.secs.flatMap(s => s.itens)).filter(daLem(F, S));

  /* ---------------- pontuação ---------------- */
  function avaliar(it, S) {
    if (it.anul) return { st: "anul", pts: 0 };
    const r = S.r[it.n];
    if (it.t === "D") {
      const marc = S.d[it.n];
      const temTxt = (S.txt[it.n] || "").trim().length > 0;
      if (!marc && !temTxt) return { st: "b", pts: 0 };
      if (!marc) return { st: "dp", pts: 0 };                      // escrito, ainda não autoavaliado
      const soma = marc.reduce((a, i) => a + (it.rub[i] ? it.rub[i][1] : 0), 0);
      return { st: "d", pts: Math.min(3, Math.round(soma * 3 * 100) / 100) };
    }
    if (r === undefined || r === null || r === "") return { st: "b", pts: 0 };
    if (it.t === "B") {
      if (!/^\d{1,3}$/.test(r)) return { st: "b", pts: 0 };
      return parseInt(r, 10) === parseInt(it.g, 10) ? { st: "ok", pts: 2 } : { st: "err", pts: 0 };
    }
    return r === it.g ? { st: "ok", pts: VAL[it.t][0] } : { st: "err", pts: VAL[it.t][1] };
  }
  function resumo(F, S) {
    const c = { A: [0, 0, 0, 0], B: [0, 0, 0, 0], C: [0, 0, 0, 0], D: { pts: 0, n: 0, pend: 0 }, pts: 0, max: 0 };
    for (const it of itensDe(F, S)) {
      const a = avaliar(it, S); if (it.anul) continue; c.pts += a.pts; c.max += MAXT[it.t];
      if (it.t === "D") { c.D.n++; c.D.pts += a.pts; if (a.st === "dp" || (a.st === "b" && (S.txt[it.n] || "").trim())) c.D.pend++ }
      else { c[it.t][a.st === "ok" ? 0 : a.st === "err" ? 1 : 2]++; c[it.t][3] += a.pts }
    }
    return c;
  }
  const respondido = (it, S) => !!it.anul || !!S.conf[it.n] || (it.t === "D" ? (S.txt[it.n] || "").trim().length > 0 : !!S.r[it.n]);

  /* ---------------- roteamento ---------------- */
  window.addEventListener("hashchange", rota);
  async function rota() {
    const h = location.hash.replace(/^#\/?/, "").split("/");
    fechaModal();
    if (h[0] === "f" && h[1]) {
      const id = h[1];
      let F; try { F = await ficha(id) } catch (e) { app.innerHTML = `<p class="vazio">Não encontrei essa ficha. <a href="#/">Voltar ao menu</a></p>`; return }
      const S = ler(id);
      if (!S) { await menu(); abreModal(id); return }
      if (h[2] === "res" && S.fim) return resultado(F, S);
      if (S.fim && h[2] !== "res") { location.replace("#/f/" + id + "/res"); return }
      return prova(F, S);
    }
    menu();
  }

  /* ---------------- menu ---------------- */
  async function menu() {
    const cat = await catalogo();
    document.title = "Fichas de revisão PAS 2 · Ideia Física";
    $("#topo").hidden = false;
    const discs = ["Todas", ...new Set(cat.map(x => x.disc))];
    const q = busca.trim().toLowerCase();
    const lista = cat.filter(x => (filtroDisc === "Todas" || x.disc === filtroDisc) &&
      (!q || (x.titulo + " " + x.disc).toLowerCase().includes(q)));
    const grupos = {};
    for (const x of lista) (grupos[x.disc] = grupos[x.disc] || []).push(x);
    app.innerHTML = `
      <p class="intro">Escolha uma ficha, resolva como no dia da prova e descubra o seu escore bruto. São ${cat.filter(x => !x.lem).length} fichas de revisão (${cat.filter(x => !x.lem).reduce((a, x) => a + x.itens, 0)} itens) e ${cat.filter(x => x.lem).length} provas anteriores do PAS 2 na íntegra.</p>
      <div class="filtros" role="group" aria-label="Filtrar por componente">
        ${discs.map(d => `<button class="chip" data-disc="${d}" aria-pressed="${d === filtroDisc}">${d}</button>`).join("")}
      </div>
      <input class="busca" type="search" placeholder="Procurar assunto (ex.: lentes, Kant, soluções)…" value="${busca.replace(/"/g, "&quot;")}" aria-label="Procurar ficha">
      <div id="grupos">${Object.keys(grupos).length ? Object.entries(grupos).map(([d, xs]) => `
        <h2 class="disc-tit giz">${d}</h2>
        <div class="grade">${xs.map(cartaoFicha).join("")}</div>`).join("") : `<p class="vazio">Nenhuma ficha com esse nome. Tente outra palavra.</p>`}</div>`;
    app.querySelectorAll(".chip").forEach(b => b.onclick = () => { filtroDisc = b.dataset.disc; menu() });
    const inp = $(".busca", app);
    inp.oninput = () => { busca = inp.value; const pos = inp.selectionStart; menu().then(() => { const i = $(".busca", app); i.focus(); i.setSelectionRange(pos, pos) }) };
    app.querySelectorAll(".ficha").forEach(b => b.onclick = () => abreModal(b.dataset.id));
  }
  function cartaoFicha(x) {
    const S = ler(x.id); let est = "";
    if (S && S.fim && CACHE[x.id]) { const r = resumo(CACHE[x.id], S); est = `<span class="estado feita">Feita · ${fmt(r.pts)} de ${r.max}</span>` }
    else if (S && S.fim) est = `<span class="estado feita">Feita · ${S.eb != null ? fmt(S.eb) + " de " + x.max : "ver resultado"}</span>`;
    else if (S) est = `<span class="estado and">Em andamento · ${Object.keys(S.r).length + Object.keys(S.txt).filter(k => S.txt[k].trim()).length} de ${x.itens}</span>`;
    const tp = Object.entries(x.tipos).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(" · ");
    return `<button class="ficha" data-id="${x.id}">
      <span class="num">${x.disc} · ${x.rot || "Ficha " + nF(x)}</span>
      <span class="tit">${x.titulo}</span>
      <span class="meta">${x.itens} itens (${tp}) · escore máximo ${x.max}</span>${est}</button>`;
  }

  /* ---------------- modal: escolha do modo ---------------- */
  async function abreModal(id) {
    const cat = await catalogo(); const x = cat.find(y => y.id === id); if (!x) return;
    const S = ler(id);
    let lemSel = (S && S.lem) || (x.lem ? x.lem[0] : null);
    $("#modal-corpo").innerHTML = `
      <h2 id="modal-tit" class="giz">${x.titulo}</h2>
      <p class="sub">${x.disc} · ${x.rot || "Ficha " + nF(x)} · ${x.itens} itens · escore máximo ${x.max}</p>
      ${x.lem ? `<div class="lem-esc"><span>Língua estrangeira (itens 1 a 10):</span>${x.lem.map(l => `<button class="chip" data-lem="${l}" aria-pressed="${l === lemSel}">${l}</button>`).join("")}</div>` : ""}
      <div class="modos">
        <button class="modo" data-modo="final"><span class="ico">🏁</span><div><b>Gabarito comentado ao final</b><span>Resolva tudo como no dia da prova. O resultado e as resoluções aparecem quando você encerrar.</span></div></button>
        <button class="modo" data-modo="cada"><span class="ico">💡</span><div><b>Gabarito comentado em cada resposta</b><span>Marque, confira na hora e leia a resolução passo a passo antes de seguir para o próximo item.</span></div></button>
      </div>
      ${S ? `<div class="continuar"><span>${S.fim ? "Você já terminou esta ficha." : "Você tem uma tentativa em andamento."} Escolher um modo acima começa do zero.</span>
        <button class="btn" data-acao="seguir">${S.fim ? "Ver meu resultado" : "Continuar de onde parei"}</button></div>` : ""}`;
    $("#modal").hidden = false;
    $("#modal-corpo").querySelectorAll(".modo").forEach(b => b.onclick = () => {
      if (S && !S.fim && Object.keys(S.r).length && !confirm("Começar de novo apaga as marcações desta ficha. Continuar?")) return;
      const n = novo(b.dataset.modo); if (lemSel) n.lem = lemSel;
      gravar(id, n); fechaModal(); irPara("#/f/" + id);
    });
    $("#modal-corpo").querySelectorAll("[data-lem]").forEach(b => b.onclick = () => {
      lemSel = b.dataset.lem; $("#modal-corpo").querySelectorAll("[data-lem]").forEach(c => c.setAttribute("aria-pressed", c === b)) });
    const sg = $("[data-acao=seguir]", $("#modal-corpo"));
    if (sg) sg.onclick = () => { fechaModal(); irPara("#/f/" + id + (S.fim ? "/res" : "")) };
    $(".modo", $("#modal-corpo")).focus();
  }
  function fechaModal() { $("#modal").hidden = true }
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal" || e.target.dataset.acao === "fechar") fechaModal() });
  document.addEventListener("keydown", e => { if (e.key === "Escape") fechaModal() });
  function irPara(h) { if (location.hash === h) rota(); else location.hash = h }

  /* ---------------- ficha ---------------- */
  function prova(F, S) {
    document.title = F.titulo + " · Ideia Física";
    $("#topo").hidden = true;
    const itens = itensDe(F, S);
    const modoTxt = S.modo === "cada" ? "gabarito em cada resposta" : "gabarito ao final";
    let h = `<div class="barra">
      <button class="voltar" data-acao="menu">← Menu</button>
      <svg class="lamp giz" id="lamp-barra" aria-hidden="true"><use href="#lampada"/></svg>
      <div class="info"><b>${F.disc} · ${F.titulo}${F.lem ? " · " + lemDe(F, S) : ""}</b><small><span class="lg">${modoTxt} · </span><span id="conta">0</span> de ${itens.length} respondidos</small></div>
      <button class="btn" data-acao="encerrar">Encerrar<span class="lg"> e ver resultado</span></button>
      <div class="prog"><i id="prog"></i></div></div>`;
    h += blocosHTML(F, S, false);
    h += `<div class="acoes"><button class="btn" data-acao="encerrar">Encerrar e ver resultado</button></div>`;
    app.innerHTML = h;
    ligaItens(F, S, false);
    app.querySelectorAll("[data-acao=menu]").forEach(b => b.onclick = () => irPara("#/"));
    app.querySelectorAll("[data-acao=encerrar]").forEach(b => b.onclick = () => encerrar(F, S));
    progresso(F, S);
    window.scrollTo(0, 0);
  }
  function blocosHTML(F, S, revisao, filtro) {
    let h = "", vistos = new Set();
    for (const b of F.blocos) {
      let corpoBloco = "";
      for (const sec of b.secs) {
        const its = sec.itens.filter(it => (!filtro || filtro(it)) && daLem(F, S)(it));
        if (!its.length) continue;
        let tx = "";
        for (const tid of sec.textos) {
          if (vistos.has(tid)) continue; vistos.add(tid);
          const t = F.textos[tid]; if (!t) continue;
          tx += `<div class="papel"><span class="rot">${t.rot}</span>${t.img ? `<figure><img src="${t.img}" alt="${(t.alt || t.rot).replace(/"/g, "&quot;")}" loading="lazy"><figcaption>${t.leg || ""}</figcaption></figure>` : ""}${t.corpo}${t.fonte ? `<span class="fte">${t.fonte}</span>` : ""}</div>`;
        }
        const rots = sec.textos.filter(t => F.textos[t]).map(t => F.textos[t].rot).join(", ");
        corpoBloco += (revisao && tx ? `<details class="txt-rev"><summary>Rever o material de apoio (${rots})</summary>${tx}</details>` : tx) + `<div class="cmd">${sec.cmd}</div>` + its.map(it => itemHTML(it, S, revisao)).join("");
      }
      if (!corpoBloco) continue;
      h += (b.parte && !revisao ? `<h2 class="parte giz">${b.parte}</h2>` : "") + `<div class="faixa">${b.faixa}</div>` + corpoBloco;
    }
    return h;
  }
  const revelado = (it, S, revisao) => revisao || S.fim || (S.modo === "cada" && S.conf[it.n]);
  function itemHTML(it, S, revisao) {
    const rev = revelado(it, S, revisao);
    const a = avaliar(it, S);
    const cls = rev ? (it.t === "D" ? "" : a.st === "ok" ? "ok" : a.st === "err" ? "err" : "bco") : "";
    const r = S.r[it.n] ?? "";
    let h = `<section class="item ${cls}" id="i${it.n}" data-n="${it.n}">
      <div class="cab"><span class="n">${it.lab || String(it.n).padStart(2, "0")}</span><span class="tag">Tipo ${it.t}</span>${it.anul ? `<span class="tag anul">Anulado pela banca · não conta no escore</span>` : ""}${rev ? `<span class="tag">${it.assunto}</span><span class="tag">${it.dif}</span>` : ""}</div>
      <div class="enun"><p>${it.enun}</p></div>`;
    if (it.t === "C") h += `<ol class="alts">${it.alts.map((x, i) => `<li class="${rev && "ABCD"[i] === it.g ? "certa" : ""}"><span class="bdg">${"ABCD"[i]}</span><span>${x}</span></li>`).join("")}</ol>`;
    // marcação
    if (it.anul) {
      if (rev || S.modo === "cada") h += `<details class="res"><summary>Gabarito comentado</summary><div class="res-corpo">${it.res}</div></details>`;
      return h + `</section>`;
    }
    if (it.t === "A" || it.t === "C") {
      const ops = it.t === "A" ? [["C", "Certo"], ["E", "Errado"]] : [["A"], ["B"], ["C"], ["D"]];
      h += `<div class="marca-r"><span class="rot">Sua resposta:</span>${ops.map(([o, nome]) => `<button type="button" class="op${rev && o === it.g ? " gab" : ""}" data-v="${o}" aria-pressed="${r === o}" ${rev ? "disabled" : ""} aria-label="${nome || o}">${o}</button>`).join("")}
        <span class="esp"></span>${!rev && S.modo === "cada" ? `<button class="btn-mini cheio" data-acao="conferir">${r ? "Conferir" : "Deixar em branco e ver"}</button>` : ""}</div>`;
    } else if (it.t === "B") {
      h += `<div class="marca-r"><span class="rot">Sua resposta:</span><input class="num-in" inputmode="numeric" maxlength="3" placeholder="000" value="${r}" ${rev ? "disabled" : ""} aria-label="Resposta numérica, de 000 a 999"><span class="dica">${rev ? `gabarito: <b>${it.g}</b>` : "de 000 a 999"}</span>
        <span class="esp"></span>${!rev && S.modo === "cada" ? `<button class="btn-mini cheio" data-acao="conferir">${r ? "Conferir" : "Deixar em branco e ver"}</button>` : ""}</div>`;
    } else {
      const tx = (S.txt[it.n] || "").replace(/</g, "&lt;");
      h += `<div class="marca-r" style="display:block"><span class="rot">Sua resposta (escreva como na folha do PAS):</span>
        <textarea class="txt-d" ${rev ? "readonly" : ""} placeholder="Escreva aqui a sua resposta…">${tx}</textarea>
        ${!rev && S.modo === "cada" ? `<div style="margin-top:6px"><button class="btn-mini cheio" data-acao="conferir">Ver critérios e resolução</button></div>` : ""}</div>`;
    }
    if (rev) {
      if (it.t === "D") h += rubricaHTML(it, S);
      else h += vereditoHTML(it, a);
      h += `<details class="res"${!revisao && S.modo === "cada" ? " open" : ""}><summary>Gabarito comentado</summary><div class="res-corpo">${it.res}</div></details>`;
    }
    return h + `</section>`;
  }
  function vereditoHTML(it, a) {
    const sinal = x => (x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x));
    const un = x => Math.abs(x) === 1 ? "ponto" : "pontos";
    if (a.st === "ok") return `<div class="veredito ok">✓ Acertou · ${sinal(a.pts)} ${un(a.pts)}</div>`;
    if (a.st === "err") return `<div class="veredito err">✗ Errou · ${it.t === "B" ? "0 (tipo B não desconta)" : sinal(a.pts) + " " + un(a.pts)} · gabarito ${it.t === "A" ? (it.g === "C" ? "Certo" : "Errado") : it.g}</div>`;
    return `<div class="veredito bco">○ Em branco · 0 · gabarito ${it.t === "A" ? (it.g === "C" ? "Certo" : "Errado") : it.g}</div>`;
  }
  function rubricaHTML(it, S) {
    const marc = S.d[it.n] || [];
    const a = avaliar(it, S);
    return `<div class="rub"><h4>Corrija a sua resposta pela rubrica</h4>
      <p class="esperada">Marque cada critério que a sua resposta cumpre. No PAS, o item D vale de 0 a 3 pontos.</p>
      ${it.rub.map(([cri, pt], i) => `<label><input type="checkbox" data-rub="${i}" ${marc.includes(i) ? "checked" : ""}><span>${cri}</span><span class="pt">${fmt(pt * 3, 2)} pt</span></label>`).join("")}
      <div class="soma">Seus pontos neste item: <span class="sd">${S.d[it.n] ? fmt(a.pts, 2) : "—"}</span> de 3</div></div>`;
  }
  function ligaItens(F, S, revisao) {
    const porN = {}; for (const it of itensDe(F, S)) porN[it.n] = it;
    const id = F.id;
    const refaz = n => {
      const el = $("#i" + n, app); if (!el) return;
      const tmp = document.createElement("div"); tmp.innerHTML = itemHTML(porN[n], S, revisao);
      el.replaceWith(tmp.firstElementChild); progresso(F, S);
      if (revisao) atualizaPlacar(F, S);
    };
    app.onclick = e => {
      const el = e.target.closest(".item"); if (!el) return;
      const n = +el.dataset.n, it = porN[n];
      const op = e.target.closest(".op");
      if (op && !op.disabled) {
        if (S.r[n] === op.dataset.v) delete S.r[n]; else S.r[n] = op.dataset.v;
        gravar(id, S); refaz(n); return;
      }
      if (e.target.closest("[data-acao=conferir]")) {
        S.conf[n] = true; gravar(id, S); refaz(n);
        const novoEl = $("#i" + n, app); novoEl && novoEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };
    app.oninput = e => {
      const el = e.target.closest(".item"); if (!el) return;
      const n = +el.dataset.n;
      if (e.target.classList.contains("num-in")) {
        const v = e.target.value.replace(/\D/g, "").slice(0, 3); e.target.value = v;
        if (v) S.r[n] = v; else delete S.r[n];
        gravar(id, S); progresso(F, S);
        const b = $("[data-acao=conferir]", el); if (b) b.textContent = v ? "Conferir" : "Deixar em branco e ver";
      } else if (e.target.classList.contains("txt-d")) {
        S.txt[n] = e.target.value; gravar(id, S); progresso(F, S);
      }
    };
    app.onchange = e => {
      if (!e.target.dataset.rub) return;
      const el = e.target.closest(".item"), n = +el.dataset.n;
      S.d[n] = [...el.querySelectorAll("[data-rub]")].filter(x => x.checked).map(x => +x.dataset.rub);
      gravar(id, S);
      $(".sd", el).textContent = fmt(avaliar(porN[n], S).pts, 2);
      if (revisao) atualizaPlacar(F, S);
    };
  }
  function progresso(F, S) {
    const its = itensDe(F, S); const k = its.filter(it => respondido(it, S)).length;
    const c = $("#conta"); if (c) c.textContent = k;
    const p = $("#prog"); if (p) p.style.width = (100 * k / its.length) + "%";
    const l = $("#lamp-barra"); if (l) { l.style.setProperty("--luz", (k / its.length).toFixed(2)); l.classList.toggle("acesa", k === its.length) }
  }
  function encerrar(F, S) {
    const its = itensDe(F, S); const falta = its.filter(it => !respondido(it, S)).length;
    if (falta && !confirm(`Você deixou ${falta} ${falta === 1 ? "item" : "itens"} em branco. No PAS, item em branco vale 0. Encerrar mesmo assim?`)) return;
    S.fim = true; S.fimEm = Date.now(); gravar(F.id, S);
    irPara("#/f/" + F.id + "/res");
  }

  /* ---------------- resultado ---------------- */
  function frase(p) {
    if (p >= 0.8) return "A ideia acendeu de vez! Mandou muito bem.";
    if (p >= 0.6) return "Lâmpada acesa! Revise os erros para brilhar ainda mais.";
    if (p >= 0.4) return "A corrente já passa. Leia as resoluções e feche o circuito.";
    if (p >= 0.2) return "O circuito ainda tem fios soltos. Revise com calma e tente de novo.";
    return "Circuito aberto: comece pelas resoluções e refaça a ficha.";
  }
  let filtroRev = "todos";
  function resultado(F, S) {
    document.title = "Resultado · " + F.titulo + " · Ideia Física";
    $("#topo").hidden = true;
    app.innerHTML = `<div class="barra"><button class="voltar" data-acao="menu">← Menu</button>
        <div class="info"><b>${F.disc} · ${F.titulo}${F.lem ? " · " + lemDe(F, S) : ""}</b><small>Resultado · ${S.modo === "cada" ? "gabarito em cada resposta" : "gabarito ao final"}</small></div></div>
      <div id="placar"></div>
      <div class="acoes">
        <button class="btn" data-acao="refazer">Refazer esta ficha</button>
        <button class="btn sec" data-acao="menu">Escolher outra ficha</button></div>
      <h2 class="disc-tit giz" style="margin-top:28px">Gabarito comentado</h2>
      <div class="revisao-filtro">${[["todos", "Todos os itens"], ["err", "Só os que errei"], ["bco", "Só os em branco"], ["D", "Discursivos (tipo D)"]].map(([k, t]) => `<button class="chip" data-f="${k}" aria-pressed="${filtroRev === k}">${t}</button>`).join("")}</div>
      <div id="rev"></div>`;
    atualizaPlacar(F, S);
    desenhaRevisao(F, S);
    app.querySelectorAll("[data-acao=menu]").forEach(b => b.onclick = () => irPara("#/"));
    $("[data-acao=refazer]", app).onclick = () => abreModal(F.id);
    app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => {
      filtroRev = b.dataset.f; app.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", x === b)); desenhaRevisao(F, S);
    });
    window.scrollTo(0, 0);
  }
  function desenhaRevisao(F, S) {
    const f = filtroRev === "todos" ? null : filtroRev === "D" ? it => it.t === "D" :
      it => it.t !== "D" && avaliar(it, S).st === filtroRev;
    const h = blocosHTML(F, S, true, f);
    $("#rev").innerHTML = h || `<p class="vazio">Nenhum item nesse filtro. 🎉</p>`;
    ligaItens(F, S, true);
  }
  function atualizaPlacar(F, S) {
    const c = resumo(F, S), p = Math.max(0, c.pts) / c.max;
    S.eb = c.pts; gravar(F.id, S);
    const linha = (t, v) => `<tr><td>${NOMES[t]}</td><td>${v[0]}</td><td>${v[1]}</td><td>${v[2]}</td><td>${fmt(v[3])}</td></tr>`;
    const its = itensDe(F, S);
    const mapa = its.map(it => { const a = avaliar(it, S); const k = it.anul ? "anul" : it.t === "D" ? "d" : a.st === "ok" ? "ok" : a.st === "err" ? "err" : "bco";
      return `<a class="${k}" href="#i${it.n}" data-ir="${it.n}" title="Item ${it.lab || it.n}">${it.lab || it.n}</a>` }).join("");
    $("#placar").innerHTML = `<div class="placar">
        <svg class="lamp giz${p >= 0.6 ? " acesa" : ""}" style="--luz:${Math.min(1, p / 0.6).toFixed(2)}" aria-hidden="true"><use href="#lampada"/></svg>
        <p class="eb giz">Escore bruto: <b>${fmt(c.pts)}</b> obtido em <b>${c.max}</b> possível</p>
        <p class="frase">${frase(p)}</p>
        <p class="pct">${c.pts < 0 ? "No PAS o escore pode ficar negativo: o erro em A e C desconta. " : ""}Aproveitamento: ${fmt(100 * p, 1)}% do escore máximo.</p></div>
      ${c.D.n ? `<div class="aviso">${c.D.pend ? `<b>Falta corrigir ${c.D.pend} ${c.D.pend === 1 ? "item D" : "itens D"}.</b> ` : ""}Os itens D entram no escore pelos critérios que você marcar na rubrica de cada um (de 0 a 3 pontos), como na calculadora do PAS.</div>` : ""}
      <table class="tab-res"><thead><tr><th>Tipo</th><th>Acertos</th><th>Erros</th><th>Brancos</th><th>Pontos</th></tr></thead><tbody>
        ${["A", "C", "B"].filter(t => c[t].slice(0, 3).some(Boolean)).map(t => linha(t, c[t])).join("")}
        ${c.D.n ? `<tr><td>${NOMES.D}</td><td colspan="3">${c.D.n} ${c.D.n === 1 ? "item" : "itens"} · de 0 a ${3 * c.D.n} pontos</td><td>${fmt(c.D.pts)}</td></tr>` : ""}
        <tr class="soma"><td colspan="4">Escore bruto</td><td>${fmt(c.pts)} / ${c.max}</td></tr></tbody></table>
      <div class="mapa">${mapa}</div>
      <p class="legenda-mapa">Verde: acerto · vermelho: erro · cinza: em branco · amarelo: discursivo. Toque no número para ver o item.</p>`;
    $("#placar").querySelectorAll("[data-ir]").forEach(a => a.onclick = e => {
      e.preventDefault();
      let el = $("#i" + a.dataset.ir, app);
      if (!el) { filtroRev = "todos"; app.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", x.dataset.f === "todos")); desenhaRevisao(F, S); el = $("#i" + a.dataset.ir, app) }
      el && el.scrollIntoView({ behavior: "smooth", block: "start" });
      const d = el && $("details", el); if (d) d.open = true;
    });
  }

  rota();
})();
