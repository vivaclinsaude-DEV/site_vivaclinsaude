import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { ClinicSyncGate, clinicSyncUrl, clinicVersionToken, validClinicVersionToken, hasUnsavedClinicFields, isPullToRefresh, bindClinicSyncTriggers } from "../app/clinic-live-sync.ts";
import { GET, PUT } from "../app/api/clinic-state/route.ts";
import { PUT as savePatient } from "../app/api/patients/manage/route.ts";
import { medicalRecordStorageKey } from "../app/medical-record-storage.ts";
import { createSupabaseDatabase } from "../app/supabase-database.ts";

test("a resposta anterior a uma gravação nunca substitui alterações locais", () => {
  const gate = new ClinicSyncGate();
  const epoch = gate.epoch;
  assert.equal(gate.canApply(epoch, false), true);
  gate.beginWrite(); gate.beginWrite();
  assert.equal(gate.canApply(epoch, false), false);
  gate.finishWrite();
  assert.equal(gate.writing, true);
  gate.finishWrite();
  assert.equal(gate.canApply(epoch, false), false);
  assert.equal(gate.canApply(gate.epoch, true), false);
  const next = gate.epoch;
  gate.acceptedRead();
  assert.equal(gate.canApply(next, false), false);
  assert.equal(hasUnsavedClinicFields({patients:[{id:1}]}, {patients:[{id:1}]}), false);
  assert.equal(hasUnsavedClinicFields({patients:[{id:1}]}, {patients:[{id:2}]}), true);
});
test("checagem leve, leitura completa e gesto vertical", () => {
  const version = clinicVersionToken("2026-12-29T09:00:00+00:00");
  assert.equal(version,"2026-12-29T09:00:00.000Z");
  assert.ok(validClinicVersionToken(version));
  assert.ok(validClinicVersionToken("none"));
  assert.equal(validClinicVersionToken("anything"),false);
  assert.equal(new URL(clinicSyncUrl(version,false),"http://localhost").searchParams.get("since"),version);
  assert.equal(new URL(clinicSyncUrl(version,true),"http://localhost").searchParams.get("since"),null);
  assert.equal(isPullToRefresh({x:80,y:30},{x:84,y:125}),true);
  assert.equal(isPullToRefresh({x:80,y:30},{x:180,y:125}),false);
  assert.equal(isPullToRefresh({x:80,y:130},{x:84,y:25}),false);
});
test("sincronização suspensa em segundo plano e retomada ao voltar", () => {
  const win = new EventTarget(), doc = new EventTarget();
  let interval, cleaned = false;
  win.setInterval = fn => {interval = fn;return 1;};
  win.clearInterval = () => {cleaned = true;};
  doc.visibilityState = "visible";
  const calls = [];
  const unbind = bindClinicSyncTriggers(force => calls.push(force),win,doc);
  interval(); doc.visibilityState = "hidden"; interval(); win.dispatchEvent(new Event("focus"));
  doc.visibilityState = "visible"; doc.dispatchEvent(new Event("visibilitychange"));
  win.dispatchEvent(new Event("online"));
  assert.deepEqual(calls,[false,true,true]);
  unbind(); assert.equal(cleaned,true);
  win.dispatchEvent(new Event("focus"));
  assert.deepEqual(calls,[false,true,true]);
});

test("dois dispositivos: alteração de cadastro visível, leitura sem gravação e rejeição de revisão antiga", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at TEXT NOT NULL,updated_by INTEGER)");
  const version = "2026-12-29T12:00:00.000Z";
  const initial = {patients:[],appointments:[],professionals:[{id:42,name:"Profissional fictício",specialty:"Gastroenterologia",active:true}],configItems:{},legacy:{preservar:true}};
  db.prepare("INSERT INTO clinic_state VALUES ('main',?,?,1)").run(JSON.stringify(initial),version);
  const previous = { db:globalThis.__VIVACLIN_SUPABASE_DB__, env:globalThis.__VIVACLIN_ENV__, ready:globalThis.__VIVACLIN_AUTH_READY__ };
  const queries=[];
  globalThis.__VIVACLIN_ENV__=undefined;
  globalThis.__VIVACLIN_AUTH_READY__=Promise.resolve();
  globalThis.__VIVACLIN_SUPABASE_DB__={prepare(query){
    queries.push(query);
    if(query.includes("FROM auth_sessions"))return {bind:()=>({first:async()=>({id:1,username:"teste@example.invalid",display_name:"Teste",role:"Master",active:1,must_change_password:0})})};
    if(/FROM (pacientes|consultas|profissionais|auth_users)\b/.test(query))return {all:async()=>({results:[]})};
    const stmt=db.prepare(query);
    const bind=(...args)=>({first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)});
    return {...bind(),bind};
  }};
  const auth={Cookie:"vivaclin_session=synthetic"};
  const get=(since,headers=auth)=>GET(new Request("http://127.0.0.1"+clinicSyncUrl(since,!since),{headers}));
  const total=()=>db.prepare("SELECT total_changes() as n").get().n;
  try {
    assert.equal((await get(version,{})).status,401);
    assert.equal((await GET(new Request("http://127.0.0.1/api/clinic-state?sync=1&since=invalido",{headers:auth}))).status,400);
    queries.length=0;
    let before=total();
    const stable=await get(version);
    assert.equal(stable.status,200);assert.equal(stable.headers.get("cache-control"),"private, no-store");
    assert.deepEqual(await stable.json(),{unchanged:true,updatedAt:version});
    assert.ok(!queries.some(query=>query.includes("SELECT payload")));
    assert.equal(total(),before);
    const saved=await savePatient(new Request("http://127.0.0.1/api/patients/manage",{method:"PUT",headers:auth,body:JSON.stringify({patient:{id:"p1",name:"Paciente sintético"}})}));
    assert.equal(saved.status,200,await saved.clone().text());
    before=total();
    const updated=await get(version);
    assert.equal(updated.status,200,await updated.clone().text());
    const state=await updated.json();
    assert.equal(state.payload.patients[0].name,"Paciente sintético");
    assert.notEqual(clinicVersionToken(state.updatedAt),version);
    assert.equal(total(),before);
    const conflict=await PUT(new Request("http://127.0.0.1/api/clinic-state",{method:"PUT",headers:{...auth,"x-vivaclin-state-version":version},body:JSON.stringify({configItems:{Convenios:[]}})}));
    assert.equal(conflict.status,409,await conflict.clone().text());
    assert.equal((await conflict.json()).code,"CLINIC_SYNC_CONFLICT");
    assert.equal(total(),before);
    assert.equal(JSON.parse(db.prepare("SELECT payload FROM clinic_state WHERE state_key='main'").get().payload).legacy.preservar,true);
    const booking = { date:"2027-01-05",time:"14:30",patient:"Paciente sintético",detail:"Gastroenterologia • Profissional fictício",status:"Agendada",consultationType:"Consulta" };
    const booked=await PUT(new Request("http://127.0.0.1/api/clinic-state",{method:"PUT",headers:auth,body:JSON.stringify({appointments:[booking],agendaBooking:{key:medicalRecordStorageKey(booking),professionalId:42}})}));
    assert.equal(booked.status,200,await booked.clone().text());
    const confirmed=await booked.json();
    assert.ok(clinicVersionToken(confirmed.updatedAt));
    const next=await (await get(clinicVersionToken(state.updatedAt))).json();
    assert.equal(next.payload.appointments[0].patient,booking.patient);
    assert.equal(next.payload.appointments[0].time,"14:30");
    assert.equal(next.payload.patients[0].name,"Paciente sintético");

  } finally {globalThis.__VIVACLIN_SUPABASE_DB__=previous.db;globalThis.__VIVACLIN_ENV__=previous.env;globalThis.__VIVACLIN_AUTH_READY__=previous.ready;db.close();}
});
test("Supabase consulta apenas o carimbo de revisão", async t => {
  const version="2026-12-29T12:00:00.000Z";
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(new URL(url).searchParams.get("select"),"updated_at");
    assert.equal(new URL(url).searchParams.get("state_key"),"eq.main");
    assert.equal(options.method,"GET");
    return Response.json([{updated_at:version}]);
  });
  const db=createSupabaseDatabase("https://fixture.example.test","sb_secret_fixture");
  assert.deepEqual(await db.prepare("SELECT updated_at FROM clinic_state WHERE state_key = 'main'").first(),{updated_at:version});
});
