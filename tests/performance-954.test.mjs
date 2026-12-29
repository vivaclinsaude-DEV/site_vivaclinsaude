import test from 'node:test';
import assert from 'node:assert/strict';
import { consultationFieldsChanged } from '../app/consultation-write-diff.ts';
import { createSupabaseDatabase } from '../app/supabase-database.ts';

test('unchanged structured fields do not require an UPDATE; changed/null/missing fields do', () => {
  const row = { status:'Finalizada', forma_pagamento:'Pix', status_financeiro:'Pago', hora_consulta:'09:00:00', valor:'150.00', eh_retorno:false };
  assert.equal(consultationFieldsChanged(row, {...row, hora_consulta:'09:00', valor:150, eh_retorno:0}), false);
  for (const change of [{status:'Agendada'}, {forma_pagamento:null}, {valor:151}, {eh_retorno:1}, {hora_consulta:'09:01'}, {modalidade:'Presencial'}]) assert.equal(consultationFieldsChanged(row, change), true);
  assert.equal(consultationFieldsChanged(undefined, {status:'Agendada'}), true);
  assert.equal(consultationFieldsChanged({hora_consulta:'09:00:01'}, {hora_consulta:'09:00'}), true);
});

test('1000 unchanged consultations generate zero candidates; one change generates one', () => {
  const rows = Array.from({length:1000}, (_,id) => ({id,status:'Finalizada',forma_pagamento:'Pix',status_financeiro:'Pago'}));
  assert.equal(rows.filter(row=>consultationFieldsChanged(row,{status:'Finalizada',forma_pagamento:'Pix',status_financeiro:'Pago'})).length,0);
  assert.equal(rows.filter(row=>consultationFieldsChanged(row,{status:'Finalizada',forma_pagamento:row.id===500?'Dinheiro':'Pix',status_financeiro:'Pago'})).length,1);
});

test('Supabase projections: registry returns key, session excludes password, consultation read excludes related patient data', async () => {
  const previous = globalThis.fetch;
  const requests=[];
  globalThis.fetch=async (url,opts)=>{
    const parsed=new URL(url); requests.push({url:parsed,opts});
    const response=parsed.pathname.endsWith('/auth_sessions')?[{user_id:1}]:parsed.pathname.endsWith('/auth_users')?[{id:1}]:[{state_key:'patient-registration'}];
    return Response.json(response);
  };
  try {
    const db=createSupabaseDatabase('https://example.test','sb_secret_fake');
    await db.prepare("UPDATE clinic_state SET payload = ?, updated_at = ? WHERE state_key = 'patient-registration' AND updated_at = ? RETURNING state_key").bind('{}','new','old').first();
    await db.prepare("INSERT INTO clinic_state (state_key, payload, updated_at) VALUES ('patient-registration', ?, ?) ON CONFLICT(state_key) DO NOTHING RETURNING state_key").bind('{}','new').first();
    await db.prepare('SELECT u.id FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ? AND u.active = 1').bind('token',1).first();
    await db.prepare('SELECT id, status, data_consulta, hora_consulta, paciente_nome_snapshot, especialidade_snapshot, profissional_snapshot, tipo_convenio, tipo_consulta, modalidade, eh_retorno, valor, forma_pagamento, status_financeiro FROM consultas').all();
    assert.equal(requests[0].url.searchParams.get('select'),'state_key');
    assert.equal(requests[1].url.searchParams.get('select'),'state_key');
    assert.equal(requests[0].url.searchParams.get('updated_at'),'eq.old');
    assert.doesNotMatch(requests[3].url.searchParams.get('select'),/password_hash|password_salt/);
    assert.doesNotMatch(requests[4].url.searchParams.get('select'),/paciente:|cpf|telefone/);
    assert.equal(requests[4].opts.cache,'no-store');
  } finally { globalThis.fetch=previous; }
});

 test('optional return projection sends only an RPC request with no patient parameters', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    assert.equal(new URL(url).pathname, '/rest/v1/rpc/vivaclin_portal_return_projection');
    assert.equal(opts.method,'POST');
    assert.equal(opts.body,'{}');
    assert.equal(opts.cache,'no-store');
    return Response.json([{pending:{test:{requestedAt:'2026-12-09'}}}]);
  };
  try {
    const db=createSupabaseDatabase('https://example.test','sb_secret_fake');
    assert.deepEqual(await db.readPortalReturnProjection(),{test:{requestedAt:'2026-12-09'}});
  } finally { globalThis.fetch=previous; }
});
