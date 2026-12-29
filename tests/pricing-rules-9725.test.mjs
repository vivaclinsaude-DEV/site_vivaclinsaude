import test from "node:test";
import assert from "node:assert/strict";
import { activePricingConflictIds, datedPrivateConsultationPrice, effectivePricingRule,
  savePricingRuleChange, setPricingRuleActive, withApprovedPrivateAdjustments } from "../app/consultation-price-validity.ts";
import { publicBookingPrice } from "../app/public-booking.ts";
import { mergeClinicStatePayload, clinicStateConfirmsClinicalWrite } from "../app/clinic-state-persistence.ts";

const rule = (overrides = {}) => ({
  id: "original", plan: "Particular", specialty: "Geriatria", mode: "fixed",
  value: 250, active: true, startsOn: "2027-01-01",
  privateAdjustment: true, bookingAdjustment: true, ...overrides,
});
const draftOf = ({ id, active, ...draft }) => draft;
const noNewId = () => assert.fail("Editing must not generate a new ID");
const reload = rules => withApprovedPrivateAdjustments(JSON.parse(JSON.stringify(rules)));
const quote = (rules, date, created, professional = "", marked = "2026-12-25") =>
  datedPrivateConsultationPrice(rules, "Geriatria", "Particular", "Consulta", date, professional, created, marked);

test("editing date and price preserves ID, count and status; seed is not recreated on reload", () => {
  const before = withApprovedPrivateAdjustments([]);
  const selected = before.find(r => r.specialty === "Geriatria" && r.startsOn === "2027-01-01" && !r.patientRegisteredFrom);
  const result = savePricingRuleChange(before, { ...draftOf(selected), startsOn: "2027-01-02", value: 300, patientRegisteredFrom: "" }, selected.id, noNewId);
  assert.equal(result.ok, true);
  assert.equal(result.rules.length, before.length);
  const saved = result.rules.find(r => r.id === selected.id);
  assert.equal(saved.active, true);
  assert.equal(saved.value, 300);
  assert.equal(saved.startsOn, "2027-01-02");
  assert.equal(saved.patientRegisteredFrom, undefined);
  assert.deepEqual(reload(result.rules).map(r => r.id), before.map(r => r.id));
  assert.equal(quote(reload(result.rules), "2027-01-05"), 300);
  const inactive = setPricingRuleActive(result.rules, selected.id, false);
  const editedInactive = savePricingRuleChange(inactive.rules, { ...draftOf(saved), value: 325 }, selected.id, noNewId);
  assert.equal(editedInactive.rules.find(r => r.id === selected.id).active, false);
  assert.deepEqual(savePricingRuleChange(result.rules, draftOf(selected), "missing", noNewId), { ok: false, reason: "missing" });
});

test("actual active conflicts are normalized; inactive historical rules do not prevent corrections", () => {
  const one = rule({ professional: null, patientRegisteredFrom: null });
  const duplicate = rule({ id: "other", plan: " particular ", professional: "Todos os profissionais", patientRegisteredFrom: "" });
  assert.deepEqual(savePricingRuleChange([one], draftOf(duplicate), null, noNewId), { ok: false, reason: "duplicate" });
  assert.equal(savePricingRuleChange([one], { ...draftOf(one), value: 300 }, one.id, noNewId).ok, true);
  const inactive = setPricingRuleActive([one, duplicate], duplicate.id, false);
  assert.equal(inactive.ok, true);
  assert.equal(savePricingRuleChange(inactive.rules, { ...draftOf(one), value: 300 }, one.id, noNewId).ok, true);
  assert.deepEqual(setPricingRuleActive(inactive.rules, duplicate.id, true), { ok: false, reason: "duplicate" });
  const newRule = savePricingRuleChange([one], { ...draftOf(one), startsOn: "2027-03-01" }, null, () => "new-rule");
  assert.equal(newRule.rules.length, 2);
  assert.equal(newRule.rules[1].id, "new-rule");
});

test("only identical active scopes are reported; different dates, registration, professional or specialty are valid", () => {
  const one = rule();
  const other = rule({ id: "another", value: 300 });
  const items = [one, other, rule({ id: "inactive", active: false }),
    rule({ id: "later", startsOn: "2027-02-01" }), rule({ id: "specific", professional: "Dra. Teste" }),
    rule({ id: "cutoff", patientRegisteredFrom: "2026-12-18" }), rule({ id: "gastro", specialty: "Gastroenterologia" })];
  assert.deepEqual([...activePricingConflictIds(items)], ["original", "another"]);
  assert.equal(items.length, 7);
  assert.equal(quote(items.slice(0, 2), "2027-01-05"), 250);
});

test("custom saved rule matching seed replaces it; moving date does not resurrect a default", () => {
  const custom = rule({ id: "custom-rule", professional: "", patientRegisteredFrom: null, value: 300 });
  const initial = withApprovedPrivateAdjustments([custom]);
  assert.equal(initial.length, 9);
  assert.equal(initial.some(r => r.id === "particular-marcacao-3-2"), false);
  const saved = savePricingRuleChange(initial, { ...draftOf(custom), startsOn: "2027-01-03" }, custom.id, noNewId);
  const after = reload(saved.rules);
  assert.equal(after.length, initial.length);
  assert.equal(after.some(r => r.id === "particular-marcacao-3-2"), false);
  assert.equal(quote(after, "2027-01-05"), 300);
});

test("advance booking uses appointment date for all three specialties, and blank registration permits any patient", () => {
  let rules = withApprovedPrivateAdjustments([]);
  for (const specialty of ["Geriatria", "Gastroenterologia", "Reumatologia"]) {
    const general = rules.find(r => r.specialty === specialty && r.startsOn === "2027-01-01" && !r.patientRegisteredFrom);
    const saved = savePricingRuleChange(rules, {...draftOf(general), value: 300, patientRegisteredFrom: ""}, general.id, noNewId);
    assert.equal(saved.ok, true);
    rules = saved.rules;
    for (const created of [undefined, "2026-12-17", "2026-12-18", "2027-01-04"]) {
      const getPrice = (date, type = "Consulta") => publicBookingPrice({pricingRules: reload(rules)}, specialty, "Particular", type, date, "", created, "2026-12-25").amount;
      assert.equal(getPrice("2026-12-31"), 200);
      assert.equal(getPrice("2027-01-05"), 300);
      assert.equal(getPrice("2027-01-05", "Retorno"), 0);
    }
  }
});

test("keeps the established priority of specialty, professional, effective date and eligible registration", () => {
  const items = [
    rule({ id: "old", startsOn: "2026-01-01", value: 200 }),
    rule({ id: "base", value: 300 }),
    rule({ id: "eligible", patientRegisteredFrom: "2026-12-18", value: 320 }),
    rule({ id: "doctor", professional: "Dra. Teste", startsOn: "2026-12-01", value: 280 }),
    rule({ id: "later", startsOn: "2027-02-01", value: 350 }),
    rule({ id: "general", specialty: "Especialidades médicas", professional: "Dra. Teste", value: 400 }),
  ].map(r => ({ ...r, pricingCatalogInitialized: true }));
  assert.equal(quote(items, "2027-01-05"), 300);
  assert.equal(quote(items, "2027-01-05", "2026-12-17"), 300);
  assert.equal(quote(items, "2027-01-05", "2026-12-18"), 320);
  assert.equal(quote(items, "2027-01-05", "2026-12-18", "Dra. Teste"), 280);
  assert.equal(quote(items, "2027-02-01", "2026-12-18"), 350);
  assert.equal(effectivePricingRule(items, "Particular", "Geriatria", "2027-01-05", true, "Dra. Teste", "", {}).id, "doctor");
  const insurance = { id: "insurance", active: true, plan: "IPSM", specialty: "Especialidades médicas", value: 135, mode: "fixed" };
  assert.equal(publicBookingPrice({ pricingRules: [...items, insurance] }, "Geriatria", "IPSM", "Consulta", "2027-01-05").amount, 135);
});

test("pricing-only snapshot updates preserve patients and appointments, and persistence confirms the new rules", () => {
  const previous = { pricingRules: [rule()], appointments: [{ id: 1, value: 200, date: "2026-12-30" }], patients: [{ id: 2 }] };
  const saved = savePricingRuleChange(previous.pricingRules, { ...draftOf(previous.pricingRules[0]), value: 300 }, "original", noNewId);
  const incoming = JSON.parse(JSON.stringify({ pricingRules: saved.rules }));
  const merged = mergeClinicStatePayload(previous, incoming);
  assert.deepEqual(merged.appointments, previous.appointments);
  assert.deepEqual(merged.patients, previous.patients);
  assert.equal(clinicStateConfirmsClinicalWrite(merged, incoming), true);
  assert.equal(clinicStateConfirmsClinicalWrite(previous, incoming), false);
  assert.equal(clinicStateConfirmsClinicalWrite({}, incoming), false);
});
