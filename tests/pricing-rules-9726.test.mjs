import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  savePricingRuleChange, deleteInactivePricingRule, setPricingRuleActive,
  pricingRuleMatchesFilters, pricingFiltersAfterSave, emptyPricingRuleFilters,
  withApprovedPrivateAdjustments, datedPrivateConsultationPrice,
} from "../app/consultation-price-validity.ts";
import { mergeClinicStatePayload, clinicStateConfirmsClinicalWrite } from "../app/clinic-state-persistence.ts";

const rule = (overrides = {}) => ({
  id: "reumato-old", plan: "Particular", specialty: "Reumatologia",
  mode: "fixed", value: 200, active: false, startsOn: "2027-01-01",
  privateAdjustment: true, bookingAdjustment: true, ...overrides,
});
const draft = ({ id, active, ...fields }) => fields;
const reload = rules => withApprovedPrivateAdjustments(JSON.parse(JSON.stringify(rules)));

test("new R$300 rule can be added when equivalent R$200 rule is inactive", () => {
  const old = rule({ professional: null, patientRegisteredFrom: "" });
  const created = savePricingRuleChange([old], { ...draft(old), value: 300, professional: "Todos os profissionais", patientRegisteredFrom: undefined }, null, () => "new-id");
  assert.equal(created.ok, true);
  assert.equal(created.rule.id, "new-id");
  assert.equal(created.rule.active, true);
  assert.equal(created.rules.length, 2);
  assert.deepEqual(created.rules[0], old);
  assert.equal(datedPrivateConsultationPrice(reload(created.rules), "Reumatologia", "Particular", "Consulta", "2027-01-05", "", undefined, "2026-12-25"), 300);
  assert.deepEqual(savePricingRuleChange(created.rules, draft(old), null, () => assert.fail("duplicate ID")), { ok: false, reason: "duplicate" });
  assert.deepEqual(setPricingRuleActive(created.rules, old.id, true), { ok: false, reason: "duplicate" });
});

test("newly saved active rule is visible even with the inactive status filter", () => {
  const filters = { ...emptyPricingRuleFilters(), plan: "Particular", specialty: "Reumatologia", status: "inactive", startsOn: "2027-02-01" };
  const saved = rule({ active: true, value: 300 });
  assert.equal(pricingRuleMatchesFilters(saved, filters), false);
  const updated = pricingFiltersAfterSave(filters, saved);
  assert.equal(updated.status, "active");
  assert.equal(updated.startsOn, "");
  assert.equal(updated.plan, saved.plan);
  assert.equal(updated.specialty, saved.specialty);
  assert.equal(pricingRuleMatchesFilters(saved, updated), true);
  assert.equal(pricingRuleMatchesFilters(rule(), updated), false);
});

test("compatible filters are preserved and professional aliases match correctly", () => {
  const filters = { ...emptyPricingRuleFilters(), plan: "particular", specialty: "Reumatologia", professional: "__general__", status: "inactive" };
  const saved = rule({ professional: "Todos os profissionais" });
  assert.equal(pricingRuleMatchesFilters(saved, filters), true);
  assert.equal(pricingFiltersAfterSave(filters, saved), filters);
  assert.equal(pricingRuleMatchesFilters(rule({ professional: "Dra. Exemplo" }), filters), false);
});

test("only the chosen inactive rule is deleted and the remaining catalog is unchanged except for initialization marker", () => {
  const old = rule({ pricingCatalogInitialized: true });
  const active = rule({ id: "active", active: true, value: 300 });
  const another = rule({ id: "another", startsOn: "2026-01-01" });
  const input = [old, active, another];
  const result = deleteInactivePricingRule(input, old.id);
  assert.equal(result.ok, true);
  assert.deepEqual(result.removed, old);
  assert.deepEqual(result.rules, [{ ...active, pricingCatalogInitialized: true }, another]);
  assert.equal(input.length, 3);
  assert.deepEqual(reload(result.rules), result.rules);
});

test("inactive default seed does not reappear after deletion or refresh", () => {
  const defaults = withApprovedPrivateAdjustments([]);
  const seed = defaults.find(r => r.specialty === "Reumatologia" && r.startsOn === "2027-01-01" && !r.patientRegisteredFrom);
  const disabled = setPricingRuleActive(defaults, seed.id, false);
  const result = deleteInactivePricingRule(disabled.rules, seed.id);
  assert.equal(result.ok, true);
  const loaded = reload(result.rules);
  assert.equal(loaded.length, defaults.length - 1);
  assert.equal(loaded.some(item => item.id === seed.id), false);
  const replacement = savePricingRuleChange(loaded, { ...draft(seed), value: 300 }, null, () => "replacement");
  assert.equal(replacement.ok, true);
  assert.equal(reload(replacement.rules).some(item => item.id === seed.id), false);
  assert.equal(datedPrivateConsultationPrice(reload(replacement.rules), "Reumatologia", "Particular", "Consulta", "2027-01-05", "", undefined, "2026-12-25"), 300);
});

test("active, missing, ambiguous and last-rule deletions are refused", () => {
  assert.deepEqual(deleteInactivePricingRule([rule({ active: true })], "reumato-old"), { ok: false, reason: "active" });
  assert.deepEqual(deleteInactivePricingRule([rule()], "wrong"), { ok: false, reason: "missing" });
  assert.deepEqual(deleteInactivePricingRule([rule()], "reumato-old"), { ok: false, reason: "last" });
  assert.deepEqual(deleteInactivePricingRule([rule(), rule({ active: true })], "reumato-old"), { ok: false, reason: "ambiguous" });
});

test("confirmed catalog deletion preserves historical appointments and patients", () => {
  const previous = { pricingRules: [rule(), rule({ id: "retained", active: true, value: 300 })],
    appointments: [{ id: 12, price: 200, date: "2026-12-30" }], patients: [{ id: "patient" }] };
  const result = deleteInactivePricingRule(previous.pricingRules, "reumato-old");
  const incoming = JSON.parse(JSON.stringify({ pricingRules: result.rules }));
  const merged = mergeClinicStatePayload(previous, incoming);
  assert.deepEqual(merged.appointments, previous.appointments);
  assert.deepEqual(merged.patients, previous.patients);
  assert.equal(clinicStateConfirmsClinicalWrite(merged, incoming), true);
  assert.equal(clinicStateConfirmsClinicalWrite(previous, incoming), false);
});

test("UI wires explicit save, confirmation, status feedback and excludes stale autosave pricing", () => {
  const source = readFileSync(new URL("../app/ClinicSystem.tsx", import.meta.url), "utf8");
  assert.match(source, /field !== "pricingRules"/);
  assert.match(source, /await persistClinicState\(\{ configItems: updatedItems, pricingRules: nextRules \}\)/);
  assert.match(source, /await persistClinicState\(\{ pricingRules: nextRules \}\)/);
  assert.match(source, /revealPricingRule\(result.rule\)/);
  assert.match(source, /if \(!window.confirm\("Excluir definitivamente esta regra INATIVA/);
  assert.match(source, /rule.active === false && isAdministrativeRole\(currentRole\).*deletePricingRule\(rule\)\}>Excluir/);
  assert.match(source, /pricingFeedback.kind === "error" \? "alert" : "status"/);
});
