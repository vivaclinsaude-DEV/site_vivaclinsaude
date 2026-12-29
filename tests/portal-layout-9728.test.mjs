import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = name => readFile(new URL("../" + name, import.meta.url), "utf8");

test("administrative login, booking, and patient access reuse the same shell and logo", async () => {
  const [layout, employee, patient, css] = await Promise.all([
    read("app/PortalAccessLayout.tsx"), read("app/ClinicSystem.tsx"), read("app/portal-paciente/PatientPortal.tsx"), read("app/globals.css"),
  ]);
  assert.match(layout, /className="vivaclin-portal-brand"/);
  assert.match(layout, /<ClinicWelcomeBanner\s*\/>/);
  assert.match(layout, /className="portal-tabs vivaclin-portal-tabs"/);
  assert.match(layout, /href="\/">Portal Vivaclin/);
  assert.match(layout, /href="\/portal-paciente">Portal do Paciente/);
  assert.match(employee, /<PortalAccessLayout portal="admin" variant="login"/);
  assert.match(patient, /<PortalAccessLayout portal="patient" variant="booking"/);
  assert.match(patient, /<PortalAccessLayout portal="patient" variant=\{mode\}/);
  assert.match(patient, /hidden=\{mode !== "booking"\}/);
  assert.match(css, /\.vivaclin-portal-brand::before\s*\{[^}]*mask: url\("\/vivaclin-marca-estetoscopio.svg"\)/);
  assert.match(css, /grid-template-areas: "intro panel" "story panel"/);
  assert.match(css, /grid-template-areas: "intro" "panel" "story"/);
});

test("the insurance restriction is enforced in both the public API and the booking write", async () => {
  const [api, server, booking] = await Promise.all([
    read("app/api/public-booking/route.ts"), read("app/auth-server.ts"), read("app/agendamento/BookingFlow.tsx"),
  ]);
  assert.match(api, /attendanceType === "Convênio" && !catalog\.insurancePlans\.includes\(plan\)/);
  assert.match(server, /input\.attendanceType === "Convênio" && !publicBookingInsurancePlans\(state\)\.includes\(input\.plan\)/);
  assert.match(api, /INVALID_PUBLIC_BOOKING_PLAN/);
  assert.match(booking, /catalog\.insurancePlans\.map\(item => <option key=\{item\} value=\{item\}>\{portalInsuranceDisplayName\(item\)\}/);
});
