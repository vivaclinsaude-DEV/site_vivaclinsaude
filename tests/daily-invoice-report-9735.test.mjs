import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { buildDailyInvoiceReport, dailyInvoiceWorkbookRows, dailyInvoiceHeaders, isDailyInvoiceIssuer } from "../app/daily-invoice-report.ts";
import { buildClinicWorkbook } from "../app/database-backup-xlsx.ts";

const date = "2027-01-05";
const patient = { id:"p1", name:"Paciente de Teste", cpf:"01234567890", street:"Rua de Teste", number:"15", complement:"Apto 2", neighborhood:"Bairro Teste", city:"Contagem", state:"MG", zipCode:"01234567", phone:"99", clinicalNote:"Não exportar" };
const professionals = [
  {id:1,name:"Dra. Danielle Lima da Costa",registration:"97775",council:"CRM-MG",active:true,email:"danielle@example.invalid",isDoctor:true},
  {id:2,name:"Dra. Juliana Coimbra Mendonça",registration:"100919",council:"CRM-MG",active:true,email:"juliana@example.invalid",isDoctor:true},
];
const visit = {date,time:"09:00",patient:patient.name,patientId:"p1",detail:"Clínico Geral • Dra. Danielle Lima da Costa",status:"Finalizada",plan:"Particular",price:300.12};
const id1 = "10000000-aaaa-4aaa-8aaa-111111111111", id2 = "20000000-aaaa-4aaa-8aaa-222222222222";
const danielle = {...visit,plan:"Fácil Consulta",externalFiscalId:id1,professionalId:1,price:0};
const juliana = {...visit,plan:"Consultas Externas",externalFiscalId:id2,professionalId:2,detail:"Clínico Geral • Dra. Juliana Coimbra Mendonça",price:0};
const ledger = {entries:[{account:{key:"external:"+id1,owner:"Médica",doctorId:"danielle",originalCents:22000},originalCents:10000,grossCents:10300,netCents:10010}],events:[]};
const fiscal = [{id:id2,doctorId:"juliana",amountCents:19000}];
const report = (issuer, visits, people=[patient], receipts=ledger, fiscalRecords=fiscal, doctors=professionals) => buildDailyInvoiceReport(date,issuer,visits,people,doctors,receipts,fiscalRecords);

test("relatório diário da clínica inclui somente atendimentos finalizados na data de atendimento",()=>{
  const result = report("clinic",[visit,{...visit,status:"Agendada"},{...visit,status:"Anulada"},{...visit,status:"Faltou"},{...visit,date:"2027-01-04"},danielle,juliana,{...visit,time:"10:00",plan:"Fácil Consulta",price:150}]);
  assert.equal(result.rows.length,2);
  assert.equal(result.totalCents,45012);
  assert.equal(result.rows[0].cpf,"012.345.678-90");
  assert.match(result.rows[0].address,/Rua de Teste, 15.*Apto 2.*Bairro Teste.*Contagem\/MG.*01234-567/);
  assert.deepEqual(Object.keys(result.rows[0]).sort(),["address","cpf","name","review","valueCents"]);
  assert.ok(!JSON.stringify(result).includes("clinicalNote"));
});

test("separa estritamente as médicas e usa valor da consulta, não parcela, taxa, bruto ou líquido",()=>{
  assert.equal(report("danielle",[visit,danielle,juliana]).totalCents,22000);
  assert.equal(report("juliana",[visit,danielle,juliana]).totalCents,19000);
  assert.equal(report("danielle",[visit,danielle,juliana]).rows.length,1);
  assert.equal(report("juliana",[visit,danielle,juliana]).rows.length,1);
  assert.equal(report("danielle",[danielle],undefined,ledger,fiscal,[]).totalCents,22000);
});

test("conflito de titularidade não atribui a nenhuma médica",()=>{
  const conflict = [...fiscal,{id:id1,doctorId:"juliana",amountCents:22000}];
  for(const issuer of ["danielle","juliana"]) {
    const result = report(issuer,[danielle],undefined,ledger,conflict);
    assert.equal(result.rows.length,0);
    assert.equal(result.unassignedExternal,1);
  }
});

test("externa sem valor confirmado permanece sinalizada e não vira consulta gratuita",()=>{
  const result=report("danielle",[danielle],undefined,{entries:[],events:[]},[]);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].valueCents,null);
  assert.match(result.rows[0].review,/Valor não registrado/);
  assert.equal(result.withoutAmount,1);
  assert.equal(result.totalCents,0);
  assert.equal(report("danielle",[{...danielle,externalReceipt:{amountCents:15000}}],undefined,{entries:[],events:[]},[]).totalCents,15000);
});

test("não atribui CPF ou endereço de homônimo nem substitui identificador divergente",()=>{
  const other={...patient,id:"p2",cpf:"12345678909"};
  const visits=[{...visit,patientId:"missing"},{...visit,patientId:undefined},{...visit,patientCpf:other.cpf}];
  const result=report("clinic",visits,[patient,other]);
  for (const row of result.rows) {
    assert.equal(row.cpf,""); assert.equal(row.address,""); assert.match(row.review,/Vínculo do paciente/);
  }
  const unique=report("clinic",[{...visit,patientId:undefined}]);
  assert.match(unique.rows[0].review,/Vínculo por nome/);
  assert.equal(unique.rows[0].cpf,""); assert.equal(unique.rows[0].address,"");
  assert.equal(report("clinic",[{...visit,patientId:undefined,patientCpf:patient.cpf}]).rows[0].cpf,"012.345.678-90");
});

test("zero, ausência de valor e endereço incompleto são distintos; exporta números e identificadores como texto",()=>{
  const rows=report("clinic",[{...visit,price:0},{...visit,price:undefined},{...visit,price:300}], [{...patient,zipCode:""}]);
  assert.equal(rows.rows[0].valueCents,0); assert.match(rows.rows[0].review,/Sem cobrança/);
  assert.equal(rows.rows[1].valueCents,null);
  assert.match(rows.rows[0].review,/Endereço\/CEP incompleto/); assert.equal(rows.totalCents,30000);
  const workbook=buildClinicWorkbook([{name:"Atendimentos",title:"Teste fictício",headers:dailyInvoiceHeaders,rows:dailyInvoiceWorkbookRows(rows),rowHeight:70,columnWidths:[34,19,65,25,48]}],{title:"Teste",creator:"Teste",createdAt:new Date().toISOString(),description:"Teste"});
  const worksheet=strFromU8(unzipSync(workbook)["xl/worksheets/sheet1.xml"]);
  assert.match(worksheet,/r="B3"[^>]*t="inlineStr"/); assert.match(worksheet,/012\.345\.678-90/);
  assert.match(worksheet,/r="D3"[^>]*><v>0<\/v>/);
  assert.match(worksheet,/r="D4"[^>]*\/>/); assert.match(worksheet,/r="D5"[^>]*><v>300<\/v>/);
  assert.match(worksheet,/ht="70"/);
});

test("endpoint exclusivo de leitura com autenticação financeira e sem cache",()=>{
  const route=readFileSync(new URL("../app/api/finance/daily-invoices/route.ts",import.meta.url),"utf8");
  const auth=readFileSync(new URL("../app/auth-server.ts",import.meta.url),"utf8").split("export async function dailyInvoiceReportOperation")[1].split("export async function externalConsultationsMonth")[0];
  assert.match(route,/private, no-store/); assert.doesNotMatch(route,/export (?:async function|const) POST/);
  assert.match(auth,/!isAdministrativeRole\(user.role\) && user.role !== "Gerente"/); assert.match(auth,/snapshot \?\? null, true, true, true/);
  assert.doesNotMatch(auth,/savePatientSnapshot|UPDATE |INSERT |DELETE /);
  assert.ok(isDailyInvoiceIssuer("clinic")); assert.ok(!isDailyInvoiceIssuer("all"));
});

test("API lê o cadastro e a consulta estruturada sem escrever no banco sintético", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { GET } = await import("../app/api/finance/daily-invoices/route.ts");
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE clinic_state (state_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by INTEGER)");
  db.exec("CREATE TABLE auth_users (display_name TEXT, username TEXT, role TEXT, active INTEGER)");
  db.exec("CREATE TABLE consultas (id INTEGER PRIMARY KEY, data_consulta TEXT, hora_consulta TEXT, status TEXT, tipo_convenio TEXT, forma_pagamento TEXT, valor REAL, status_financeiro TEXT, tipo_consulta TEXT, modalidade TEXT, eh_retorno INTEGER, paciente_nome_snapshot TEXT, especialidade_snapshot TEXT, profissional_snapshot TEXT, cpf_snapshot TEXT)");
  db.prepare("INSERT INTO consultas VALUES (11, ?, '09:00', 'Finalizada', 'Particular', 'Pix', 300.12, 'Pago', 'Consulta', 'Presencial', 0, ?, 'Clínico Geral', ?, ?)").run(date, patient.name, professionals[0].name, patient.cpf);
  const original = JSON.stringify({appointments:[{...danielle,id:12,time:"10:00"},{...juliana,id:13,time:"11:00"}],patients:[patient],professionals,receiptsLedger:ledger,externalConsultationReceipts:{[id2]:fiscal[0]}});
  db.prepare("INSERT INTO clinic_state VALUES ('main', ?, '2027-01-05T12:00:00Z', 15)").run(original);
  const totalChanges = () => db.prepare("SELECT total_changes() as count").get().count;
  const before = totalChanges();
  const previousEnv = globalThis.__VIVACLIN_ENV__, previousReady = globalThis.__VIVACLIN_AUTH_READY__;
  let role = "Gerente", firstAccess = false;
  globalThis.__VIVACLIN_AUTH_READY__ = Promise.resolve();
  globalThis.__VIVACLIN_ENV__ = { DB: { prepare(sql) {
    if (sql.includes("FROM auth_sessions")) return { bind: () => ({ first: async () => ({id:15,username:"gerente@example.invalid",display_name:"Teste",role,active:1,must_change_password:Number(firstAccess)}) }) };
    const statement = db.prepare(sql);
    const bind = (...params) => ({ first: async () => statement.get(...params), all: async () => ({results:statement.all(...params)}), run: async () => statement.run(...params) });
    return {...bind(),bind};
  } } };
  const get = (issuer="clinic", auth=true, day=date) => GET(new Request("https://vivaclin.example.test/api/finance/daily-invoices?" + new URLSearchParams({date:day,issuer}), { headers:auth?{Cookie:"vivaclin_session=test"}:{} }));
  try {
    assert.equal((await get("clinic",false)).status,401);
    for(const denied of ["Usuário","Profissional","Marketing"]) {role=denied;assert.equal((await get()).status,403);}
    role="Gerente";firstAccess=true;assert.equal((await get()).status,401);firstAccess=false;
    assert.equal((await get("all")).status,400);assert.equal((await get("clinic",true,"2027-02-31")).status,400);
    const response=await get();
    assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"private, no-store");
    const {report:clinic}=await response.json();
    assert.equal(clinic.totalCents,30012);assert.equal(clinic.rows[0].cpf,"012.345.678-90");
    assert.equal((await (await get("danielle")).json()).report.totalCents,22000);
    assert.equal((await (await get("juliana")).json()).report.totalCents,19000);
    assert.equal(totalChanges(),before);
    assert.equal(db.prepare("SELECT payload FROM clinic_state WHERE state_key = 'main'").get().payload,original);
  } finally {globalThis.__VIVACLIN_ENV__=previousEnv;globalThis.__VIVACLIN_AUTH_READY__=previousReady;db.close();}
});
