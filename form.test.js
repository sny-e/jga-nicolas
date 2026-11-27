const test = require("node:test");
const assert = require("node:assert/strict");
const JGA = require("./form.js");

const full = () => ({
  name: "  Max Muster ",
  avail: { w1: "nein", w2: "vielleicht", w3: "kann", w4: "kann" },
  destination: "", budget: "400", activities: "Rafting", mood: "4", remarks: "", botcheck: false,
});

test("WEEKENDS: vier Wochenenden chronologisch mit Favorit und Hinweis", () => {
  assert.deepEqual(JGA.WEEKENDS.map(w => w.key), ["w1", "w2", "w3", "w4"]);
  assert.equal(JGA.WEEKENDS[3].label, "Fr 9. – So 11. April");
  assert.equal(JGA.WEEKENDS[3].favorite, true);
  assert.equal(JGA.WEEKENDS[2].note, "De Nicolas chan am Fritig wahrschindli nöd frei neh");
  assert.equal(JGA.WEEKENDS[0].label, "Fr 26. – So 28. Februar");
});

test("validate: leeres Objekt meldet alle Pflichtfelder", () => {
  const r = JGA.validate({});
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["budget", "name", "w1", "w2", "w3", "w4"]);
});

test("validate: Name nur aus Leerzeichen gilt als leer", () => {
  const d = full(); d.name = "   ";
  assert.equal(JGA.validate(d).errors.name, "Bitte trag din Name ih.");
});

test("validate: fehlendes Wochenende", () => {
  const d = full(); delete d.avail.w2;
  assert.equal(JGA.validate(d).errors.w2, "Bitte bi jedem Wuchenend öpis uswähle.");
});

test("validate: Budget nur ganze Zahl > 0", () => {
  for (const bad of ["400.-", "ca. 400", "0", "-50", "400.5", "", " "]) {
    const d = full(); d.budget = bad;
    assert.equal(JGA.validate(d).errors.budget, "Bitte e ganzi Zahl in CHF igeh.", bad);
  }
  const d = full(); d.budget = " 400 ";
  assert.equal(JGA.validate(d).errors.budget, undefined);
});

test("validate: vollständige Eingabe ist ok", () => {
  assert.deepEqual(JGA.validate(full()), { ok: true, errors: {} });
});

test("buildPayload: Klartext-Felder für die Mail", () => {
  const p = JGA.buildPayload(full(), "KEY");
  assert.equal(p.access_key, "KEY");
  assert.equal(p.subject, "JGA-Fragebogen – Max Muster");
  assert.equal(p.from_name, "JGA-Fragebogen");
  assert.equal(p["Name"], "Max Muster");
  assert.equal(p["Fr 9. – So 11. April"], "Gaht");
  assert.equal(p["Fr 19. – So 21. März"], "Vilicht");
  assert.equal(p["Fr 26. – So 28. Februar"], "Gaht nöd");
  assert.equal(p["Budget max. (CHF)"], "400");
  assert.equal(p["Destination"], "–");
  assert.equal(p["Aktivitäten"], "Rafting");
  assert.equal(p["Stimmung (1–5)"], "4");
  assert.equal(p["Bemerkungen"], "–");
  assert.equal(p.botcheck, false);
});

test("buildPayload: Honeypot als Boolean (Web3Forms-Checkbox)", () => {
  const d = full(); d.botcheck = true;
  assert.equal(JGA.buildPayload(d, "K").botcheck, true);
  delete d.botcheck;
  assert.equal(JGA.buildPayload(d, "K").botcheck, false);
});

test("buildPayload: fehlende Stimmung als Strich", () => {
  const d = full(); d.mood = undefined;
  assert.equal(JGA.buildPayload(d, "K")["Stimmung (1–5)"], "–");
});

test("buildResult: Erfolg und Fehler", () => {
  assert.deepEqual(JGA.buildResult(true, { success: true }), { ok: true, message: "Dini Antworte sind acho." });
  const net = { ok: false, message: "Abschicke het nöd klappt. Prüef dini Verbindig und probiers nomal." };
  const srv = { ok: false, message: "Öpis isch schiefgloffe. Bitte nomal i paar Minute probiere!" };
  assert.deepEqual(JGA.buildResult(false, null, false), net);
  assert.deepEqual(JGA.buildResult(true, { success: false }), srv);
  assert.deepEqual(JGA.buildResult(false, { success: false, message: "Too may requests" }), srv);
  assert.deepEqual(JGA.buildResult(false, null), srv);
});

test("fetchWithTimeout: hängender Request wird nach Frist abgebrochen", async () => {
  const hang = (url, opts) => new Promise((_, reject) => {
    opts.signal.addEventListener("abort", () => reject(new Error("aborted")));
  });
  const t0 = Date.now();
  await assert.rejects(JGA.fetchWithTimeout(hang, "u", {}, 50));
  assert.ok(Date.now() - t0 < 1000);
});

test("fetchWithTimeout: schnelle Antwort kommt durch", async () => {
  const fast = async () => "res";
  assert.equal(await JGA.fetchWithTimeout(fast, "u", {}, 1000), "res");
});
