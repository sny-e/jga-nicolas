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
  assert.equal(JGA.WEEKENDS[2].note, "Nicolas bekommt den Freitag wahrscheinlich nicht frei");
  assert.equal(JGA.WEEKENDS[0].label, "Fr 26. – So 28. Februar");
});

test("validate: leeres Objekt meldet alle Pflichtfelder", () => {
  const r = JGA.validate({});
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["budget", "name", "w1", "w2", "w3", "w4"]);
});

test("validate: Name nur aus Leerzeichen gilt als leer", () => {
  const d = full(); d.name = "   ";
  assert.equal(JGA.validate(d).errors.name, "Bitte deinen Namen eintragen.");
});

test("validate: fehlendes Wochenende", () => {
  const d = full(); delete d.avail.w2;
  assert.equal(JGA.validate(d).errors.w2, "Bitte für jedes Wochenende eine Antwort wählen.");
});

test("validate: Budget nur ganze Zahl > 0", () => {
  for (const bad of ["400.-", "ca. 400", "0", "-50", "400.5", "", " "]) {
    const d = full(); d.budget = bad;
    assert.equal(JGA.validate(d).errors.budget, "Bitte eine ganze Zahl in CHF eingeben.", bad);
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
  assert.equal(p["Fr 9. – So 11. April"], "Kann");
  assert.equal(p["Fr 19. – So 21. März"], "Vielleicht");
  assert.equal(p["Fr 26. – So 28. Februar"], "Kann nicht");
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
  assert.deepEqual(JGA.buildResult(true, { success: true }), { ok: true, message: "Danke! Deine Antworten sind angekommen." });
  const fail = { ok: false, message: "Senden hat nicht geklappt. Prüfe deine Verbindung und versuche es nochmals." };
  assert.deepEqual(JGA.buildResult(false, null), fail);
  assert.deepEqual(JGA.buildResult(true, { success: false }), fail);
});
