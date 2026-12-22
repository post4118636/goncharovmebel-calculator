(function () {
  var API = "https://goncharovmebel-vk.spru.run";
  var CFG = { categories: [], options: [], materials: [], countertops: [], plans: [], prepayment_pct: 70, phone: "" };
  var state = { category: null, material: null, countertop: null, topW: "", options: {}, plan: null, w: "", d: "", h: "", sketch: null, sketchName: null, sketchUrl: null };
  var UTM = (function () {
    var p = new URLSearchParams(window.location.search), o = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) {
      var v = p.get(k);
      if (v) o[k] = v;
    });
    o["vk_referrer"] = document.referrer || "";
    return o;
  })();
  var GOALS_SENT = {};

  // Отправка цели в пиксель VK Рекламы
  function reachGoal(goal, value) {
    try {
      if (!CFG.vk_pixel_id || GOALS_SENT[goal]) return;
      GOALS_SENT[goal] = true;
      var t = window._tmr = window._tmr || [];
      t.push({ type: "reachGoal", id: CFG.vk_pixel_id, value: value ? String(value) : "0", goal: goal });
    } catch (e) { /* пиксель не должен ломать форму */ }
  }

  // Свой счётчик воронки: считаем шаги на нашем сервере, а не только в пикселе VK.
  function track(event, extra) {
    try {
      var body = {
        event: event,
        category: state.category || "",
        utm_source: UTM.utm_source || "",
        utm_medium: UTM.utm_medium || "",
        utm_campaign: UTM.utm_campaign || "",
        utm_content: UTM.utm_content || "",
        vk_referrer: UTM.vk_referrer || ""
      };
      if (extra) {
        Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
      }
      if (navigator.sendBeacon) {
        navigator.sendBeacon(API+"/api/track", new Blob([JSON.stringify(body)], { type: "text/plain;charset=UTF-8" }));
      } else {
        fetch(API+"/api/track", { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify(body) });
      }
    } catch (e) { /* трекинг не должен ломать форму */ }
  }

  var ICONS = {
    kitchen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 9h16"/><path d="M8 6.2h.01M12 6.2h.01M8 13h.01M8 16.5h.01M12 13h.01M16 13h.01M12 16.5h.01"/></svg>',
    wardrobe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="2.5" width="17" height="19" rx="2"/><path d="M12 2.5v19"/><path d="M10 10.5v3M14 10.5v3"/></svg>',
    cabinet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M12 3v18"/><path d="M10 11.5h4"/></svg>',
    built_in: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M9 4v16M15 4v16"/><path d="M10.5 11h1M16.5 11h1"/></svg>',
    tvzone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M9 21h6M12 17v4"/><path d="M6.5 10.5h5"/></svg>'
  };

  function $(id) { return document.getElementById(id); }
  function money(v) {
    return Math.round(v || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  var STEPS = ["step1", "step2", "stepTv", "step3", "step4", "success"];
  function show(id) {
    STEPS.forEach(function (k) { $(k).classList.toggle("hidden", k !== id); });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cat() {
    return CFG.categories.filter(function (c) { return c.id === state.category; })[0] || CFG.categories[0];
  }
  function isMaterialCat() {
    var c = cat();
    return c && (c.flow === "materials");
  }
  function hasCountertop() {
    var c = cat();
    return !!(c && c.id === "kitchen");
  }
  function lengthMeters() {
    var mm = parseLen(state.w);
    return mm ? parseFloat(mm) / 1000 : 0;
  }
  // Длина столешницы в метрах (может быть меньше длины кухни).
  function topLengthMeters() {
    var mm = parseLen(state.topW);
    return mm ? parseFloat(mm) / 1000 : 0;
  }

  function renderCats() {
    var box = $("cats");
    box.innerHTML = "";
    CFG.categories.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cat" + (state.category === c.id ? " active" : "");
      b.innerHTML = '<span class="ic">' + (ICONS[c.id] || ICONS.tvzone) + '</span><span class="t">' + esc(c.title) + "</span>";
      b.addEventListener("click", function () {
        state.category = c.id;
        state.material = null;
        state.countertop = null;
        state.topW = "";
        var tw = $("topW");
        if (tw) tw.value = "";
        state.options = {};
        state.plan = null;
        state.sketch = null;
        state.sketchName = null;
        state.sketchUrl = null;
        var i2 = $("sketch2");
        if (i2) i2.value = "";
        ["sketchName", "sketchName2"].forEach(function (id) {
          var el = $(id);
          if (el) el.textContent = "";
        });
        renderCats();
        renderMats();
        renderTops();
        renderOpts();
        updateSketchBlock();
        $("toStep2").disabled = false;
        // Выбрали тип мебели — сразу идём к размерам, без отдельной кнопки «Дальше».
        track("cat_selected", { category: c.id });
        goStep2();
      });
      box.appendChild(b);
    });
  }

  // Для ТВ-зоны эскиз прикладывается на отдельном шаге — в форме контактов
  // вторая кнопка не нужна, чтобы не путать.
  function updateSketchBlock() {
    var c = cat();
    var block = $("sketchBlock2");
    if (!block) return;
    var custom = !!(c && c.flow === "custom");
    block.style.display = custom ? "none" : "";
  }

  function renderMats() {
    var box = $("mats");
    box.innerHTML = "";
    CFG.materials.forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mat" + (state.material === m.id ? " active" : "");
      b.textContent = m.title;
      b.addEventListener("click", function () {
        state.material = m.id;
        renderMats();
        renderOpts();
        renderEstimate();
        updateStep3State();
        track("mat_selected", { category: state.category });
      });
      box.appendChild(b);
    });
  }

  // Обязательные выборы на шаге «Материал и опции»: материал фасадов всегда,
  // столешница — там, где она есть (кухня).
  function missingSelections() {
    var miss = [];
    if (isMaterialCat() && !state.material) miss.push("выберите материал фасадов");
    if (hasCountertop() && !state.countertop) miss.push("выберите материал столешницы");
    if (hasCountertop() && state.countertop && !topLengthMeters()) miss.push("укажите длину столешницы");
    return miss;
  }

  function updateStep3State() {
    var btn = $("toStep4");
    var miss = missingSelections();
    if (btn) btn.disabled = miss.length > 0;
    var hint = $("matHint");
    if (hint) {
      hint.textContent = miss.length
        ? miss.join(", ")
        : "";
    }
    renderMatDesc();
  }

  // Мелкий текст под опциями: ключевая особенность выбранного материала.
  function renderMatDesc() {
    var box = $("matDesc");
    if (!box) return;
    var parts = [];
    var m = selectedMaterial();
    if (m && m.desc) parts.push(m.desc);
    var t = selectedTop();
    if (t && t.desc) parts.push(t.desc);
    box.innerHTML = "";
    parts.forEach(function (p) {
      var el = document.createElement("p");
      el.className = "md-p";
      el.textContent = p;
      box.appendChild(el);
    });
  }

  function renderTops() {
    var block = $("topBlock");
    if (!block) return;
    var show_ = hasCountertop();
    block.classList.toggle("hidden", !show_);
    if (!show_) { state.countertop = null; state.topW = ""; return; }
    updateTopLenBlock();
    var box = $("tops");
    box.innerHTML = "";
    CFG.countertops.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mat" + (state.countertop === t.id ? " active" : "");
      b.textContent = t.title;
      b.addEventListener("click", function () {
        state.countertop = t.id;
        renderTops();
        updateTopLenBlock();
        renderEstimate();
        updateStep3State();
        track("top_selected", { category: state.category });
      });
      box.appendChild(b);
    });
  }

  // Поле длины столешницы появляется только после выбора материала столешницы.
  function updateTopLenBlock() {
    var b = $("topLenBlock");
    if (!b) return;
    b.classList.toggle("hidden", !(hasCountertop() && state.countertop));
  }

  function optVisible(o) {
    var c = cat();
    if (!c) return false;
    if (o.categories && o.categories.indexOf(c.id) === -1) return false;
    if (o.only_materials && o.only_materials.indexOf(state.material) === -1) return false;
    return true;
  }

  function renderOpts() {
    var box = $("opts");
    box.innerHTML = "";
    CFG.options.forEach(function (o) {
      if (!optVisible(o)) return;
      var lab = document.createElement("label");
      lab.className = "opt";
      var inp = document.createElement("input");
      inp.type = "checkbox";
      inp.checked = !!state.options[o.id];
      inp.addEventListener("change", function () {
        state.options[o.id] = inp.checked;
        renderEstimate();
      });
      var sp = document.createElement("span");
      sp.className = "ot";
      sp.textContent = o.title;
      var pc = document.createElement("span");
      pc.className = "op";
      pc.textContent = o.pct ? "+" + o.pct + "%" : "+" + money(o.per_meter) + "/м";
      lab.appendChild(inp); lab.appendChild(sp); lab.appendChild(pc);
      box.appendChild(lab);
    });
  }

  function renderPlans() {
    var box = $("plans");
    box.innerHTML = "";
    CFG.plans.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mat" + (state.plan === p.id ? " active" : "");
      b.textContent = p.title;
      b.addEventListener("click", function () {
        state.plan = p.id;
        renderPlans();
      });
      box.appendChild(b);
    });
  }

  function materialPrice(m) {
    if (!m) return 0;
    var c = cat();
    if (c && c.id === "cabinet") return m.price_cabinet || m.price || 0;
    return m.price || 0;
  }
  function countertopPrice(t) {
    return t ? (t.price || 0) : 0;
  }
  function selectedMaterial() {
    return CFG.materials.filter(function (x) { return x.id === state.material; })[0] || null;
  }
  function selectedTop() {
    return CFG.countertops.filter(function (x) { return x.id === state.countertop; })[0] || null;
  }

  function estimate() {
    var c = cat();
    var len = lengthMeters();
    // База — корпус с обычной фурнитурой (без фасадов и столешницы).
    var base = (c && c.rate ? c.rate : 0) * len;
    var opts = CFG.options.filter(function (o) { return state.options[o.id] && optVisible(o); });
    // Проценты (фрезеровка, премиум-фурнитура) считаются от базы — корпуса.
    var pctSum = 0;
    var perMeter = 0;
    opts.forEach(function (o) {
      if (o.pct) pctSum += o.pct;
      else if (o.per_meter) perMeter += o.per_meter * len;
    });
    var optsSum = base * pctSum / 100 + perMeter;
    // Фасады и столешница добавляются к полученной сумме.
    // Столешница считается по своей длине — она может быть короче кухни.
    var facades = materialPrice(selectedMaterial()) * len;
    var top = countertopPrice(selectedTop()) * topLengthMeters();
    var total = base + optsSum + facades + top;
    var prepay = total * (CFG.prepayment_pct || 70) / 100;
    return { cat: c, len: len, topLen: topLengthMeters(), base: base, optsSum: optsSum, facades: facades, top: top, total: total, prepay: prepay, opts: opts };
  }

  function renderEstimate() {
    var e = estimate();
    var rows = $("estRows");
    rows.innerHTML = "";
    function addRow(k, v) {
      var r = document.createElement("div");
      r.className = "est-row";
      r.innerHTML = "<span>" + esc(k) + "</span><b>" + esc(v) + "</b>";
      rows.appendChild(r);
    }
    addRow("Тип мебели", e.cat ? e.cat.title : "—");
    var lenMm = Math.round(e.len * 1000);
    addRow("Длина", lenMm ? lenMm + " мм" : "—");
    if (state.d) addRow("Глубина", toMm(state.d) + " мм");
    if (state.h) addRow("Высота", toMm(state.h) + " мм");
    if (isMaterialCat()) {
      var m = selectedMaterial();
      addRow("Материал фасадов", m ? m.title : "не выбран");
      if (hasCountertop()) {
        var t = selectedTop();
        addRow("Материал столешницы", t ? t.title : "не выбран");
        if (t) {
          var tmm = Math.round(e.topLen * 1000);
          addRow("Длина столешницы", tmm ? tmm + " мм" : "—");
        }
      }
    }
    // Что клиент выбрал по итогу — включая то, что НЕ выбрано.
    CFG.options.filter(function (o) { return (o.categories || []).indexOf(state.category) !== -1; })
      .forEach(function (o) {
        var on = !!state.options[o.id];
        var val;
        if (o.id === "hardware") {
          val = on ? "Премиум (Blum) +" + o.pct + "%" : "Польского производства (Unihopper)";
        } else if (on) val = o.pct ? "+" + o.pct + "%" : "+" + money(o.per_meter) + "/м";
        else if (o.id === "milling") val = "без фрезеровки";
        else if (o.id === "led") val = "без LED";
        else val = "не выбрано";
        addRow(o.id === "hardware" ? "Фурнитура" : o.title.replace(/\s*\(.*?\)\s*$/, ""), val);
      });
    $("estTotal").textContent = e.total ? money(e.total) : "—";
    $("estPrepay").textContent = e.total ? money(e.prepay) : "—";
    $("estPrepayLabel").textContent = "Предоплата " + (CFG.prepayment_pct || 70) + "%";
  }

  function collect() {
    state.w = $("w").value.trim();
    state.d = $("d").value.trim();
    state.h = $("h").value.trim();
  }

  // Приводит введённое значение к миллиметрам.
  // Мебельные габариты в миллиметрах (глубина 600, высота 2200, длина 2400) — это числа
  // от 300 и выше. Всё меньше считаем сантиметрами и переводим: 60 -> 600 мм, 24 -> 240 мм.
  function toMm(v) {
    var n = parseFloat(v);
    if (!isFinite(n) || n <= 0) return "";
    return String(Math.round(n >= 300 ? n : n * 10));
  }

  // Длина конструкции: принимаем миллиметры, сантиметры и метры.
  // "2400" -> 2400 мм, "240" -> 2400 мм, "2,4" или "2,4 м" -> 2400 мм.
  function parseLen(v) {
    var s = String(v == null ? "" : v).trim().toLowerCase().replace(",", ".");
    if (!s) return "";
    var n = parseFloat(s);
    if (!isFinite(n) || n <= 0) return "";
    if (/мм/.test(s)) return String(Math.round(n));
    if (/см/.test(s)) return String(Math.round(n * 10));
    if (/м/.test(s)) return String(Math.round(n * 1000));
    if (n < 10) return String(Math.round(n * 1000));       // метры без знака: 2.4 -> 2400
    if (n < 1000) return String(Math.round(n * 10));        // сантиметры: 240 -> 2400
    return String(Math.round(n));                          // миллиметры
  }

  function applyDefaults() {
    var c = cat();
    if (!c) return;
    $("d").value = c.default_depth || "";
    $("h").value = "";
    $("w").value = "";
    $("labW").firstChild.nodeValue = (c.id === "kitchen" ? "Длина фасадов" : "Длина") + " ";
  }

  function goStep2() {
    var c = cat();
    reachGoal("calc_start");
    track("start");
    $("catHint").textContent = c ? c.hint : "";
    applyDefaults();
    renderTops();
    if (c && c.flow === "custom") {
      $("tvText").textContent = CFG.tvzone_text || "";
      show("stepTv");
      return;
    }
    show("step2");
  }

  function bind() {
    $("toStep2").addEventListener("click", goStep2);
    $("toStep3").addEventListener("click", function () {
      collect();
      if (!lengthMeters()) {
        alert("Укажите длину конструкции: в мм, см или метрах");
        track("dims_invalid", { category: state.category });
        return;
      }
      track("dims_filled", { category: state.category });
      var c = cat();
      if (c && c.flow === "custom") {
        $("tvText").textContent = CFG.tvzone_text || "";
        show("stepTv");
        return;
      }
      if (c && c.flow === "materials") {
        updateStep3State();
        show("step3");
      } else {
        // Без материалов идём сразу к контактам, смету покажем после заявки.
        renderEstimate();
        reachGoal("calc_estimate");
        track("estimate_ready");
        track("form_open");
        show("step4");
      }
    });
    $("toStep4").addEventListener("click", function () {
      collect();
      var miss = missingSelections();
      if (miss.length) {
        alert("Нужно: " + miss.join(", "));
        updateStep3State();
        return;
      }
      renderEstimate();
      reachGoal("calc_estimate");
      track("estimate_ready");
      track("form_open");
      updateSketchBlock();
      show("step4");
    });
    $("tvNext").addEventListener("click", function () {
      collect();
      updateSketchBlock();
      track("form_open");
      show("step4");
    });
    ["w", "d", "h"].forEach(function (id) {
      $(id).addEventListener("input", function () { collect(); renderEstimate(); });
    });
    var quick = document.querySelectorAll("#quickLens .qbtn");
    quick.forEach(function (b) {
      b.addEventListener("click", function () {
        $("w").value = b.getAttribute("data-len");
        collect();
        track("dims_fast", { category: state.category });
        renderEstimate();
      });
    });
    $("topW").addEventListener("input", function () {
      state.topW = $("topW").value.trim();
      if (state.topW && !state._topLenTracked) {
        state._topLenTracked = true;
        track("toplen_filled", { category: state.category });
      }
      renderEstimate();
      updateStep3State();
    });
    document.querySelectorAll("[data-back]").forEach(function (b) {
      b.addEventListener("click", function () {
        var back = b.getAttribute("data-back");
        if (back === "backStep") {
          var c = cat();
          collect();
          if (c && c.flow === "custom") { show("stepTv"); return; }
          if (c && c.flow === "materials") { renderEstimate(); show("step3"); return; }
          show("step2"); return;
        }
        show(back);
      });
    });
    document.querySelectorAll(".sketch-input").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var f = this.files && this.files[0];
        state.sketch = f ? f.name : null;
        state.sketchName = f ? f.name : null;
        ["sketchName", "sketchName2"].forEach(function (id) {
          var el = $(id);
          if (el) el.textContent = f ? "Загружаем " + f.name + "…" : "";
        });
        if (!f) return;
        // грузим сразу, чтобы файл не потерялся при переходе между шагами
    uploadSketch().then(function (res) {
          var url = res && res.url;
          if (url) {
            state.sketchUrl = url;
            ["sketchName", "sketchName2"].forEach(function (id) {
              var el = $(id);
              if (el) el.textContent = "Файл прикреплён: " + f.name;
            });
          } else {
            ["sketchName", "sketchName2"].forEach(function (id) {
              var el = $(id);
              if (el) el.textContent = "Не удалось загрузить файл: " + ((res && res.error) || "ошибка");
            });
          }
        });
      });
    });
    $("submit").addEventListener("click", submit);
    updateSketchBlock();
  }

      // Запасной канал доставки: клиент -> formsubmit.co (доступен из РФ) ->
  // серверы FormSubmit дёргают наш вебхук -> наш сервер публикует заявку в ВК.
  // Дубликат письма уходит на mcday@mail.ru (тот же адрес, что и у формы).
  // Только AJAX-эндпоинт: он реально дёргает _webhook (проверено — заявки доходят до ВК).
  // Обычная форма-эндпоинт не вызывает вебхук.
  var FS_URLS = [
    "https://formsubmit.co/ajax/mcday@mail.ru"
  ];
  // Промежуточный релей: клиент -> Cloudflare Worker -> наш API -> ВК.
  // Заполняется после публикации воркера (см. WORKER_URL).
  var WORKER_URL = "";
  // ---- Независимый от spru.run канал: страница -> ntfy.sh -> GitHub Actions -> ВК.
  // Данные шифруются RSA-OAEP + AES-GCM публичным ключом, поэтому в публичной
  // очереди ntfy лежит только шифротекст.
  var NTFY_TOPIC = "goncharov-leads-7f3a";
  var NTFY_URL = "https://ntfy.sh/" + NTFY_TOPIC;
  var LEAD_PUB_B64 = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzq7l/Q2FUEniAeZAoAIordPCyF2rTNMQNEYvKMnIOZpzUnE4LsbKBvta97schI4xfeZNIPp/t0Sn550wrdXwnNsM/ecW/DKxKsNrWL4YUhoNGhrOiuWvXwp7L4MNI7wXWsh95XjzhcplJZ6g7y5Mw6HfxhZFNhYPJ87fce8U9GF3udtrJjGLftF0liBVT7oIYRDMyU/+svuPyoG160k8VZtCtN1tzzKQyl6pcCuPqh9tsSPAI0yyfkzFSR79tnNAj7AsK9yPzTJgmJJk74UELqnkDo+OjM2K5GXM46h+B4ujxrd8ranv4vFFub8UZ+7NyHLzBSUSP3uPC1n8RliXcQIDAQAB";
  function b64enc(buf) {
    var bytes = new Uint8Array(buf), s = "", CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }
  function b64dec(str) {
    var bin = atob(str), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function encryptLead(payload) {
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error("Нет WebCrypto"));
    var enc = new TextEncoder();
    var data = enc.encode(JSON.stringify(payload));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"])
      .then(function (aesKey) {
        return crypto.subtle.exportKey("raw", aesKey).then(function (rawKey) {
          return crypto.subtle.importKey("spki", b64dec(LEAD_PUB_B64), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"])
            .then(function (rsaKey) {
              return Promise.all([
                crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, aesKey, data),
                crypto.subtle.encrypt({ name: "RSA-OAEP" }, rsaKey, rawKey)
              ]);
            });
        });
      })
      .then(function (parts) {
        return { c: b64enc(parts[0]), k: b64enc(parts[1]), n: b64enc(iv.buffer), t: "" };
      });
  }
  function sendViaNtfy(payload) {
    return encryptLead(payload).then(function (blob) {
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 12000) : null;
      var body = JSON.stringify(blob);
      return fetch(NTFY_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: body,
        signal: ctrl ? ctrl.signal : undefined
      }).then(function () { if (timer) clearTimeout(timer); return true; })
        .catch(function (e) {
          if (timer) clearTimeout(timer);
          throw e;
        });
    });
  }
  // Запасной канал, полностью независимый от spru.run:
  // страница -> FormSubmit -> (серверы FormSubmit, не из РФ) -> ntfy -> релей -> ВК.
  // В очередь ntfy уходит только шифротекст, расшифровывает релей.
  function sendViaFormSubmitNtfy(payload) {
    return encryptLead(payload).then(function (blob) {
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 12000) : null;
      var params = new URLSearchParams();
      params.append("blob", JSON.stringify(blob));
      params.append("_webhook", NTFY_URL);
      params.append("_subject", "Заявка с калькулятора (резервный канал)");
      params.append("name", "");
      params.append("message", "");
      return fetch("https://formsubmit.co/ajax/mcday@mail.ru", {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: params.toString(),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function () { if (timer) clearTimeout(timer); return true; })
        .catch(function (e) {
          if (timer) clearTimeout(timer);
          if (e && (e.name === "AbortError" || /abort/i.test(String(e.message || "")))) return true;
          throw e;
        });
    });
  }
  function sendViaWorker(payload) {
    if (!WORKER_URL) return Promise.reject(new Error("релей не настроен"));
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 20000) : null;
    return fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.text(); })
      .then(function (t) { if (timer) clearTimeout(timer); return t; })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function fsBody(payload) {
    var c = cat();
    var mat = ((CFG.materials || []).filter(function (m) { return m.id === payload.material; })[0] || {}).title || payload.material || "-";
    var top = ((CFG.countertops || []).filter(function (m) { return m.id === payload.countertop; })[0] || {}).title || payload.countertop || "-";
    var plan = ((CFG.plans || []).filter(function (p) { return p.id === payload.plan; })[0] || {}).title || payload.plan || "-";
    var lines = [
      "Заявка с калькулятора (сайт)",
      "Имя: " + (payload.name || "-"),
      "Телефон: " + (payload.phone || "-"),
      "Тип мебели: " + ((c && c.title) || payload.category || "-"),
      "Размеры: " + (payload.sizes || "-"),
      "Материал фасадов: " + mat,
      "Столешница: " + top + (payload.countertop_len ? ", длина " + payload.countertop_len + " мм" : ""),
      "Опции: " + ((payload.options || []).join(", ") || "нет"),
      "Итого: " + money(payload.total) + ", предоплата 70%: " + money(payload.prepay),
      "План заказа: " + plan,
      "Комментарий: " + (payload.comment || "-"),
      "Источник: " + (payload.utm_source || "-")
    ];
    return {
      name: payload.name || "",
      message: lines.join("\n"),
      _subject: "Заявка с калькулятора: " + ((c && c.title) || "мебель") + " (" + (payload.phone || "") + ")",
      // Вебхук: серверы FormSubmit (не из РФ) дотягиваются до нашего API
      // и он публикует заявку в ВК.
      _webhook: "https://goncharovmebel-vk.spru.run/api/lead-hook",
      category: payload.category || "",
      sizes: payload.sizes || "",
      material: payload.material || "",
      countertop: payload.countertop || "",
      countertop_len: payload.countertop_len || "",
      options: (payload.options || []).join(","),
      total: String(payload.total || 0),
      prepay: String(payload.prepay || 0),
      plan: payload.plan || "",
      comment: payload.comment || "",
      utm_source: payload.utm_source || "",
      utm_medium: payload.utm_medium || "",
      utm_campaign: payload.utm_campaign || "",
      utm_content: payload.utm_content || "",
      vk_referrer: payload.vk_referrer || ""
    };
  }
  function sendViaFormSubmit(payload) {
    var body = fsBody(payload);
    var i = 0;
    function next() {
      if (i >= FS_URLS.length) return Promise.reject(new Error("Запасные каналы недоступны"));
      var url = FS_URLS[i++];
      // Content-Type: application/x-www-form-urlencoded — простой запрос без CORS-preflight.
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 12000) : null;
      var params = new URLSearchParams();
      Object.keys(body).forEach(function (k) { params.append(k, String(body[k] == null ? "" : body[k])); });
      // mode:"no-cors" — обычный cors-запрос к formsubmit.co падает с "Failed to fetch"
      // (у них нет CORS-заголовков), а simple-request в no-cors уходит нормально.
      return fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: params.toString(),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        // Ответ opaque — значит запрос дошёл до серверов FormSubmit, а они уже дёрнули
        // наш вебхук (на доставку в ВК ответ FormSubmit не влияет).
        if (timer) clearTimeout(timer);
        return true;
      }).catch(function (e) {
        if (timer) clearTimeout(timer);
        // Прерывание по таймауту: запрос уже ушёл, вебхук сработает на стороне FormSubmit.
        if (e && (e.name === "AbortError" || /abort/i.test(String(e.message || "")))) return true;
        return next();
      });
    }
    return next();
  }

  function compressImage(file, maxDim, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, maxDim / Math.max(w, h));
        var cw = Math.round(w * scale), ch = Math.round(h * scale);
        var cv = document.createElement("canvas");
        cv.width = cw; cv.height = ch;
        cv.getContext("2d").drawImage(img, 0, 0, cw, ch);
        URL.revokeObjectURL(url);
        cv.toBlob(function (blob) {
          if (blob) resolve(new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
          else resolve(file);
        }, "image/jpeg", quality);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Не удалось прочитать изображение")); };
      img.src = url;
    });
  }

  function prepareFile(file) {
    if (!file) return Promise.resolve(null);
    var isImage = /^image\//.test(file.type) && !/svg/.test(file.type);
    if (isImage && file.size > 1200000) {
      return compressImage(file, 1600, 0.82).catch(function () { return file; });
    }
    return Promise.resolve(file);
  }

  function uploadSketch() {
    var inp = null;
    document.querySelectorAll(".sketch-input").forEach(function (el) {
      if (!inp && el.files && el.files[0]) inp = el;
    });
    if (!inp) {
      if (state.sketchUrl) return Promise.resolve({ url: state.sketchUrl, error: null });
      return Promise.resolve({ url: null, error: null });
    }
    return prepareFile(inp.files[0]).then(function (file) {
      if (file.size > 8 * 1024 * 1024) {
        return { url: null, error: "файл слишком большой (" + Math.round(file.size / 1048576) + " МБ) — пришлите фото в меньшем качестве или PDF" };
      }
      var fd = new FormData();
      fd.append("file", file);
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 12000) : null;
      return fetch(API+"/api/upload", { method: "POST", body: fd, signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
        if (!r.ok) throw new Error("Сервер не принял файл (" + r.status + ")");
        return r.json();
      }).then(function (j) {
        if (timer) clearTimeout(timer);
        if (!j || !j.ok) throw new Error((j && j.error) || "Файл не загрузился");
        return { url: j.url, error: null };
      }).catch(function (e) {
        if (timer) clearTimeout(timer);
        return { url: null, error: (e && e.message) || "неизвестная ошибка" };
      });
    }).catch(function (e) {
      return { url: null, error: (e && e.message) || "неизвестная ошибка" };
    });
  }

  function showFallback(payload) {
    var fb = $("fallback");
    if (!fb) return;
    var c = cat();
    var lines = [
      "Заявка с калькулятора (сайт)",
      "Имя: " + (payload.name || "-"),
      "Телефон: " + (payload.phone || "-"),
      "Тип мебели: " + ((c && c.title) || payload.category || "-"),
      "Размеры: " + (payload.sizes || "-"),
      "Материал фасадов: " + ((CFG.materials || []).filter(function (m) { return m.id === payload.material; })[0] || {}).title || payload.material || "-",
      "Итого: " + money(payload.total) + ", предоплата 70%: " + money(payload.prepay),
      "План заказа: " + (((CFG.plans || []).filter(function (p) { return p.id === payload.plan; })[0] || {}).title || payload.plan || "-"),
      "Комментарий: " + (payload.comment || "-")
    ];
    $("fbMail").href = "mailto:mcday@mail.ru?subject=" + encodeURIComponent("Заявка с калькулятора: " + ((c && c.title) || "мебель")) + "&body=" + encodeURIComponent(lines.join("\n"));
    $("fbTg").href = "https://t.me/goncharovmebel_bot?start=site";
    fb.classList.remove("hidden");
  }

  function submit() {
    var err = $("err");
    err.classList.add("hidden");
    var name = $("name").value.trim();
    var phone = $("phone").value.trim();
    if (!name) { err.textContent = "Укажите имя"; err.classList.remove("hidden"); return; }
    if (!state.plan) { err.textContent = "Выберите, когда планируете заказывать мебель"; err.classList.remove("hidden"); return; }
    if (!phone) { err.textContent = "Укажите телефон"; err.classList.remove("hidden"); return; }
    if (!$("agree").checked) { err.textContent = "Нужно согласие на обработку персональных данных"; err.classList.remove("hidden"); return; }
    collect();
    var e = estimate();
    var sizeTxt = [parseLen(state.w), toMm(state.d), toMm(state.h)].filter(function (x) { return x !== ""; }).join(" × ") + " мм";
    var payload = {
      category: state.category,
      sizes: sizeTxt,
      material: state.material || "",
      countertop: state.countertop || "",
      countertop_len: parseLen(state.topW) || "",
      options: e.opts.map(function (o) { return o.id; }),
      total: Math.round(e.total),
      prepay: Math.round(e.prepay),
      plan: state.plan || "",
      sketch_name: state.sketchName || "",
      name: name,
      phone: phone,
      address: $("address").value.trim(),
      comment: $("comment").value.trim(),
      utm_source: UTM.utm_source || "",
      utm_medium: UTM.utm_medium || "",
      utm_campaign: UTM.utm_campaign || "",
      utm_content: UTM.utm_content || "",
      vk_referrer: UTM.vk_referrer || ""
    };
    var btn = $("submit");
    btn.disabled = true;
    btn.textContent = "Отправляем…";
    uploadSketch().then(function (res) {
      var url = (res && res.url) || state.sketchUrl;
      if (url) {
        payload.sketch = url;
      } else if (res && res.error) {
        payload.sketch_error = res.error;
        payload.comment = (payload.comment ? payload.comment + " " : "") + "[эскиз не прикрепился: " + res.error + "]";
      }
      var ctrl2 = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer2 = ctrl2 ? setTimeout(function () { try { ctrl2.abort(); } catch (e) {} }, 12000) : null;
      // Content-Type: text/plain — простой запрос без CORS-preflight.
      // Тело остаётся JSON-строкой, сервер разбирает его как JSON.
      return fetch(API+"/api/lead", {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(payload),
        signal: ctrl2 ? ctrl2.signal : undefined
      }).then(function (r) { if (timer2) clearTimeout(timer2); return r; });
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j || !res.j.ok) {
          throw new Error((res.j && res.j.error) || "Ошибка отправки");
        }
        if (payload.sketch_error) {
          $("err").textContent = "Заявка отправлена, но эскиз не прикрепился (" + payload.sketch_error + "). Пришлите его в сообщество ВК или позвоните.";
          $("err").classList.remove("hidden");
        }
        reachGoal("calc_lead", payload.total);
        track("lead", { total: payload.total, plan: payload.plan || "" });
        var txt = "Предварительная стоимость: " + money(payload.total) + ".";
        if (payload.total) txt += " Мастер перезвонит по номеру " + phone + " и уточнит детали.";
        else txt += " Мастер перезвонит, примёт эскиз и рассчитает стоимость.";
        $("okText").textContent = txt;
        renderEstimate();
        show("success");
      })
      .catch(function (ex) {
        // Основной API недоступен из этой сети — пробуем релей (Cloudflare Worker),
        // затем запасной канал (почта через FormSubmit).
        function delivered(via) {
          reachGoal("calc_lead", payload.total);
          track("lead", { total: payload.total, plan: payload.plan || "", via: via });
          var t = "Заявка отправлена!";
          if (payload.total) t += " Предварительная стоимость: " + money(payload.total) + ". Мастер перезвонит по номеру " + phone + ".";
          $("okText").textContent = t;
          renderEstimate();
          show("success");
        }
        return sendViaWorker(payload).then(function () { delivered("worker"); })
        .catch(function () {
          // Два резервных канала идут параллельно: через FormSubmit с вебхуком
          // в наш API и через FormSubmit в очередь ntfy (релей -> ВК).
          // Если один из серверов лежит, заявку доставит другой.
          // Дубли в ВК не появятся: дедуп по телефону в базе.
          return Promise.all([
            sendViaFormSubmit(payload).then(function () { return "formsubmit"; }),
            sendViaFormSubmitNtfy(payload).then(function () { return "formsubmit_ntfy"; })
          ]).then(function (vias) { delivered(vias.join("+")); });
        }).catch(function () {
          return sendViaNtfy(payload).then(function () { delivered("ntfy"); });
        }).catch(function () {
          err.textContent = (ex && ex.message ? ex.message + ". " : "") + "Заявка не отправлена. Позвоните мастеру: " + CFG.phone;
          err.classList.remove("hidden");
          if (typeof showFallback === "function") showFallback(payload);
        });
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = "Отправить заявку";
      });
  }

  window.onerror = function (msg) {
    try { track("js_error", { error: String(msg).slice(0, 180) }); } catch (e) {}
  };
  function init() {
    track("visit");
    fetch("config.json").then(function (r) { return r.json(); }).then(function (c) {
      CFG = c;
      if (c.phone) {
        $("headPhone").textContent = c.phone;
        $("headPhone").setAttribute("href", "tel:" + c.phone.replace(/[^\d+]/g, ""));
      }
      if (c.telegram_url) $("tgLink").setAttribute("href", c.telegram_url);
      if (c.telegram_bot_url) {
        $("tgBotLink").setAttribute("href", c.telegram_bot_url);
        $("tgBotLinkHead").setAttribute("href", c.telegram_bot_url);
      }
      renderCats(); renderMats(); renderTops(); renderOpts(); renderPlans(); renderEstimate();
    }).catch(function () {
      $("cats").textContent = "Не удалось загрузить данные калькулятора";
    });
    bind();
  }

  init();
})();
