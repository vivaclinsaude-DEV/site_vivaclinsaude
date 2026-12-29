import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeClinicStatePayload, savePatientSnapshot, nextClinicStateTimestamp } from '../app/clinic-state-persistence.ts';
import { createSupabaseDatabase } from '../app/supabase-database.ts';
test('partial update preserves unrelated historical data and unknown fields', () => {
  const original = { patients: [{id: 1}], appointments: [{id: 2}], medicalEvolutions: {a: 'old'}, legacy: {keep: true}, payments: [{id: 3}] };
  const before = structuredClone(original);
  const result = mergeClinicStatePayload(original, {medicalEvolutions: {b: 'new'}});
  assert.deepEqual(result, {...before, medicalEvolutions: {a: 'old', b: 'new'}});
  assert.deepEqual(original, before);
});
test('version conflict does not silently report success', async () => {
  let query, values;
  const db = {prepare(sql) {query = sql; return {bind(...args) {values = args; return {first: async () => null};}};}};
  const version = '2026-12-10T00:00:00.000Z';
  await assert.rejects(savePatientSnapshot(db, '{}', version, 1), /PATIENT_STATE_WRITE_CONFLICT/);
  assert.match(query, /AND updated_at = \?/);
  assert.equal(values[3], version);
});
test('snapshot timestamps increase even if previous version is in the future', () => {
  const previous = '2099-01-01T00:00:00.000Z';
  assert.equal(nextClinicStateTimestamp(previous), '2099-01-01T00:00:00.001Z');
});

test('local projections reuse only the raw snapshot of the current version', async (t) => {
  const originalMode = process.env.VIVACLIN_HOMOLOGACAO_LOCAL;
  process.env.VIVACLIN_HOMOLOGACAO_LOCAL = '1';
  t.after(() => {
    if (originalMode === undefined) delete process.env.VIVACLIN_HOMOLOGACAO_LOCAL;
    else process.env.VIVACLIN_HOMOLOGACAO_LOCAL = originalMode;
  });
  let row = {
    payload: JSON.stringify({ synthetic: 'x'.repeat(64 * 1024) }),
    updated_at: '2026-12-01T00:00:00.000Z',
  };
  const transfers = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const fields = new URL(url).searchParams.get('select');
    assert.equal(new URL(url).hostname, '127.0.0.1');
    let rows;
    if (options.method === 'PATCH') {
      const next = JSON.parse(options.body);
      row = { payload: next.payload, updated_at: next.updated_at };
      rows = [{ state_key: 'main' }];
    } else {
      rows = row ? [fields === 'updated_at' ? { updated_at: row.updated_at } : row] : [];
    }
    const body = JSON.stringify(rows);
    transfers.push({ fields, bytes: Buffer.byteLength(body) });
    return new Response(body);
  });
  const db = createSupabaseDatabase('http://127.0.0.1:54321', 'sb_secret_fixture');
  const first = await db.readClinicSnapshotForProjection();
  first.payload = 'modified consumer object';
  assert.deepEqual(await db.readClinicSnapshotForProjection(), row);
  assert.deepEqual(await db.readClinicSnapshotForProjection(), row);
  const baseline = transfers[0].bytes * 3;
  const measured = transfers.reduce((total, item) => total + item.bytes, 0);
  assert.equal(transfers.filter(item => item.fields === 'payload,updated_at').length, 1);
  assert.equal(transfers.length, 3);
  assert.ok(measured < baseline / 2);
  t.diagnostic(`Fixture de leitura estável: 3 → 3 chamadas, 3 → 1 payload integral, ${baseline} → ${measured} bytes de corpo.`);

  row = { payload: '{"synthetic":"other user"}', updated_at: '2026-12-01T00:00:01.000Z' };
  assert.deepEqual(await db.readClinicSnapshotForProjection(), row);
  assert.equal(transfers.at(-1).fields, 'payload,updated_at');
  const version = row.updated_at;
  await savePatientSnapshot(db, '{"synthetic":"local write"}', version, 1);
  assert.deepEqual(await db.readClinicSnapshotForProjection(), row);
  assert.equal(transfers.at(-1).fields, 'payload,updated_at');
  row = null;
  assert.equal(await db.readClinicSnapshotForProjection(), null);
  assert.equal(await db.readClinicSnapshotForProjection(), null);
  assert.equal(transfers.at(-1).fields, 'payload,updated_at');
});
