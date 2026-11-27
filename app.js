// DOM-Verdrahtung: Felder rendern, prüfen, an Web3Forms senden.
(function () {
  "use strict";
  var JGA = window.JGA;
  var ENDPOINT = "https://api.web3forms.com/submit";
  var NOT_READY = "Formular isch no nöd freigschaltet.";
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text) e.textContent = text;
    return e;
  }

  function pill(name, value, label) {
    var l = el("label");
    l.appendChild(el("input", { type: "radio", name: name, value: value }));
    l.appendChild(el("span", {}, label));
    return l;
  }

  // Wochenenden
  var wkBox = $("weekends");
  JGA.WEEKENDS.forEach(function (w) {
    var row = el("div", { class: "wk", "data-key": w.key, role: "radiogroup", "aria-label": w.label });
    var head = el("div", { class: "wk-head" });
    head.appendChild(el("span", { class: "wk-label" }, w.label));
    if (w.favorite) head.appendChild(el("span", { class: "badge fav" }, "Favorit"));
    if (w.tag) head.appendChild(el("span", { class: "badge alt" }, w.tag));
    if (w.note) head.appendChild(el("span", { class: "wk-note" }, w.note));
    row.appendChild(head);
    var pills = el("div", { class: "pills" });
    Object.keys(JGA.AVAIL_LABELS).forEach(function (v) { pills.appendChild(pill("avail-" + w.key, v, JGA.AVAIL_LABELS[v])); });
    row.appendChild(pills);
    wkBox.appendChild(row);
  });

  // Stimmung
  var moodBox = $("mood");
  [1, 2, 3, 4, 5].forEach(function (n) {
    var l = pill("mood", String(n), String(n));
    if (n === 1) l.querySelector("input").setAttribute("aria-label", "1 – Gmüetlich");
    if (n === 5) l.querySelector("input").setAttribute("aria-label", "5 – Eskalation");
    moodBox.appendChild(l);
  });

  function checked(name) {
    var c = document.querySelector('input[name="' + name + '"]:checked');
    return c ? c.value : undefined;
  }

  function collect() {
    var avail = {};
    JGA.WEEKENDS.forEach(function (w) { avail[w.key] = checked("avail-" + w.key); });
    return {
      name: $("name").value, avail: avail, destination: $("destination").value, budget: $("budget").value,
      activities: $("activities").value, mood: checked("mood"), remarks: $("remarks").value, botcheck: $("botcheck").checked,
    };
  }

  function showErrors(errors) {
    $("err-name").textContent = errors.name || "";
    $("err-budget").textContent = errors.budget || "";
    var wkErr = JGA.WEEKENDS.some(function (w) { return errors[w.key]; });
    $("err-weekends").textContent = wkErr ? JGA.MSG.weekend : "";
    JGA.WEEKENDS.forEach(function (w) {
      document.querySelector('.wk[data-key="' + w.key + '"]').classList.toggle("has-error", !!errors[w.key]);
    });
    document.querySelector('[data-field="name"]').classList.toggle("has-error", !!errors.name);
    document.querySelector('[data-field="budget"]').classList.toggle("has-error", !!errors.budget);
    document.querySelector('[data-field="weekends"]').classList.toggle("has-error", wkErr);
    var first = document.querySelector(".q.has-error");
    if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // Fehler zurücksetzen, sobald korrigiert wird
  $("jga").addEventListener("change", function () { if (document.querySelector(".has-error")) showErrorsSilently(); });
  $("jga").addEventListener("input", function () { if (document.querySelector(".has-error")) showErrorsSilently(); });
  function showErrorsSilently() {
    var errors = JGA.validate(collect()).errors;
    ["name", "budget"].forEach(function (f) {
      if (!errors[f]) { $("err-" + f).textContent = ""; document.querySelector('[data-field="' + f + '"]').classList.remove("has-error"); }
    });
    JGA.WEEKENDS.forEach(function (w) {
      if (!errors[w.key]) document.querySelector('.wk[data-key="' + w.key + '"]').classList.remove("has-error");
    });
    if (!JGA.WEEKENDS.some(function (w) { return errors[w.key]; })) {
      $("err-weekends").textContent = "";
      document.querySelector('[data-field="weekends"]').classList.remove("has-error");
    }
  }

  function thanks(name) {
    var box = el("section", { class: "thanks" });
    box.appendChild(el("h2", {}, "Ich küsse dein Herz, " + name + "!"));
    box.appendChild(el("p", {}, "Dini Antworte sind acho. Sobald Datum und Ziel stönd, ghörsch vo eus."));
    $("main").replaceChildren(box);
    window.scrollTo(0, 0);
  }

  var sending = false;
  $("jga").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (sending) return;
    var status = $("status");
    status.textContent = "";
    var data = collect();
    var v = JGA.validate(data);
    showErrors(v.errors);
    if (!v.ok) return;

    var key = window.JGA_ACCESS_KEY;
    if (!key || key === "PLATZHALTER") { status.textContent = NOT_READY; return; }

    sending = true;
    var btn = $("send");
    btn.disabled = true;
    btn.textContent = "Am Abschicke …";
    JGA.fetchWithTimeout(window.fetch.bind(window), ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(JGA.buildPayload(data, key)),
    }, 20000)
      .then(function (res) { return res.json().catch(function () { return null; }).then(function (j) { return JGA.buildResult(res.ok, j); }); })
      .catch(function () { return JGA.buildResult(false, null, false); })
      .then(function (r) {
        if (r.ok) { thanks(data.name.trim()); return; }
        sending = false;
        btn.disabled = false;
        btn.textContent = "Abschicke";
        status.textContent = r.message;
      });
  });
})();
