// Formular-Logik JGA-Fragebogen: rein, ohne DOM – im Browser als window.JGA, in Node via require.
(function (root) {
  "use strict";

  var WEEKENDS = [
    { key: "w1", label: "Fr 26. – So 28. Februar", tag: "Alternative" },
    { key: "w2", label: "Fr 19. – So 21. März" },
    { key: "w3", label: "Fr 2. – So 4. April", note: "De Nicolas chan am Fritig wahrschindli nöd frei neh" },
    { key: "w4", label: "Fr 9. – So 11. April", favorite: true },
  ];

  var AVAIL_LABELS = { kann: "Gaht", vielleicht: "Vilicht", nein: "Gaht nöd" };

  var MSG = {
    name: "Bitte trag din Name ih.",
    weekend: "Bitte bi jedem Wuchenend öpis uswähle.",
    budget: "Bitte e ganzi Zahl in CHF igeh.",
    ok: "Dini Antworte sind acho.",
    fail: "Abschicke het nöd klappt. Prüef dini Verbindig und probiers nomal.",
    server: "Öpis isch schiefgloffe. Bitte nomal i paar Minute probiere!",
  };

  function str(v) { return typeof v === "string" ? v.trim() : ""; }
  function orDash(v) { var s = str(v); return s === "" ? "–" : s; }

  function validate(data) {
    data = data || {};
    var avail = data.avail || {};
    var errors = {};
    if (str(data.name) === "") errors.name = MSG.name;
    WEEKENDS.forEach(function (w) {
      if (!Object.prototype.hasOwnProperty.call(AVAIL_LABELS, avail[w.key])) errors[w.key] = MSG.weekend;
    });
    var b = str(data.budget);
    if (!/^\d+$/.test(b) || Number(b) <= 0) errors.budget = MSG.budget;
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function buildPayload(data, accessKey) {
    var name = str(data.name);
    var p = {
      access_key: accessKey,
      subject: "JGA-Fragebogen – " + name,
      from_name: "JGA-Fragebogen",
      "Name": name,
    };
    WEEKENDS.forEach(function (w) { p[w.label] = AVAIL_LABELS[data.avail[w.key]]; });
    p["Destination"] = orDash(data.destination);
    p["Budget max. (CHF)"] = str(data.budget);
    p["Aktivitäten"] = orDash(data.activities);
    p["Stimmung (1–5)"] = orDash(data.mood);
    p["Bemerkungen"] = orDash(data.remarks);
    p.botcheck = data.botcheck === true;
    return p;
  }

  // reached = false: keine Antwort vom Server (offline, Timeout) -> Verbindungs-Hinweis; sonst Server-Störung.
  function buildResult(httpOk, json, reached) {
    if (httpOk && json && json.success === true) return { ok: true, message: MSG.ok };
    return { ok: false, message: reached === false ? MSG.fail : MSG.server };
  }

  // Bricht einen hängenden Request nach ms ab (Funkloch im Zug), damit die Fehlermeldung erscheint.
  function fetchWithTimeout(fetchFn, url, opts, ms) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, ms);
    var o = Object.assign({}, opts, { signal: ctrl.signal });
    return Promise.resolve()
      .then(function () { return fetchFn(url, o); })
      .finally(function () { clearTimeout(timer); });
  }

  var api = { fetchWithTimeout: fetchWithTimeout, MSG: MSG, WEEKENDS: WEEKENDS, AVAIL_LABELS: AVAIL_LABELS, validate: validate, buildPayload: buildPayload, buildResult: buildResult };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JGA = api;
})(this);
