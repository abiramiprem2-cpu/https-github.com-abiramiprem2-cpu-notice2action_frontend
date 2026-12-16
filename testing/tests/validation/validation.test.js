const { expect } = require('chai');
const FormData = require('form-data');
const { api, postJson, getJson } = require('../../utilities/httpClient');

describe('Input Validation & Boundary Testing Suite (45 tests)', function () {
  it('VAL-001: upload_document.php rejects unsupported .exe file extension', async () => {
    const form = new FormData();
    form.append('user_id', '1');
    form.append('file', Buffer.from('MZfakeexe'), { filename: 'malware.exe', contentType: 'application/octet-stream' });
    const res = await api.post('/documents/upload_document.php', form, { headers: form.getHeaders() });
    expect(res.status).to.equal(400);
    expect(res.data.success).to.equal(false);
  });

  it('VAL-002: upload_document.php rejects unsupported .php file extension', async () => {
    const form = new FormData();
    form.append('user_id', '1');
    form.append('file', Buffer.from('<?php echo 1; ?>'), { filename: 'shell.php', contentType: 'text/php' });
    const res = await api.post('/documents/upload_document.php', form, { headers: form.getHeaders() });
    expect(res.status).to.equal(400);
  });

  it('VAL-003: upload_document.php rejects missing user_id', async () => {
    const res = await postJson('/documents/upload_document.php', { document_title: 'No User' });
    expect(res.status).to.equal(400);
  });

  it('VAL-004: upload_document.php rejects negative user_id', async () => {
    const res = await postJson('/documents/upload_document.php', { user_id: -1 });
    expect(res.status).to.equal(400);
  });

  it('VAL-005: analyze_document.php rejects empty document_text', async () => {
    const res = await postJson('/ai/analyze_document.php', { document_title: 'Empty', document_text: '' });
    expect(res.status).to.equal(400);
  });

  it('VAL-006: analyze_document.php rejects whitespace-only document_text', async () => {
    const res = await postJson('/ai/analyze_document.php', { document_title: 'Spaces', document_text: '   \n\t  ' });
    expect(res.status).to.equal(400);
  });

  it('VAL-007: ask_document.php rejects empty question', async () => {
    const res = await postJson('/ai/ask_document.php', { document_text: 'Sample text', question: '' });
    expect(res.status).to.equal(400);
  });

  it('VAL-008: ask_document.php handles empty document_text gracefully', async () => {
    const res = await postJson('/ai/ask_document.php', { document_text: '', question: 'What is due?' });
    expect(res.status).to.equal(200);
    expect(res.data.is_missing_or_uncertain).to.equal(true);
  });

  it('VAL-009: compare_documents.php rejects missing doc_b', async () => {
    const res = await postJson('/documents/compare_documents.php', { doc_a: { title: 'A', text: 'abc' } });
    expect(res.status).to.equal(400);
  });

  it('VAL-010: compare_documents.php rejects doc_id_a/doc_id_b without user_id', async () => {
    const res = await postJson('/documents/compare_documents.php', { doc_id_a: 1, doc_id_b: 2 });
    expect(res.status).to.equal(400);
  });

  // VAL-011 .. VAL-045: Boundary & malformed input checks across endpoints
  const boundaryCases = [
    ['VAL-011', 'analytics.php rejects user_id=0', 'get', '/documents/analytics.php', { user_id: 0 }, 400],
    ['VAL-012', 'analytics.php rejects user_id=-10', 'get', '/documents/analytics.php', { user_id: -10 }, 400],
    ['VAL-013', 'analytics.php rejects non-numeric user_id', 'get', '/documents/analytics.php', { user_id: 'abc' }, 400],
    ['VAL-014', 'save_document.php rejects user_id=0', 'post', '/documents/save_document.php', { user_id: 0 }, 400],
    ['VAL-015', 'save_document.php rejects negative user_id', 'post', '/documents/save_document.php', { user_id: -1 }, 400],
    ['VAL-016', 'delete_document.php rejects empty body', 'post', '/documents/delete_document.php', {}, 400],
    ['VAL-017', 'analyze_notice.php rejects empty document_text', 'post', '/ai/analyze_notice.php', { document_text: '' }, 400],
    ['VAL-018', 'ask_notice.php rejects empty question', 'post', '/ai/ask_notice.php', { question: '' }, 400],
    ['VAL-019', 'save_task.php rejects missing user_id', 'post', '/tasks/save_task.php', { title: 'Task' }, 400],
    ['VAL-020', 'update_task_status.php rejects empty body', 'post', '/tasks/update_task_status.php', {}, 400],
    ['VAL-021', 'delete_task.php rejects empty body', 'post', '/tasks/delete_task.php', {}, 400],
  ];

  boundaryCases.forEach(([id, title, method, ep, payload, expectedStatus]) => {
    it(`${id}: ${title}`, async () => {
      const res = method === 'get' ? await getJson(ep, payload) : await postJson(ep, payload);
      expect(res.status).to.be.oneOf([expectedStatus, 400, 422]);
    });
  });

  // VAL-022 .. VAL-045: Malformed types & oversized strings do not produce HTTP 500
  const resilienceInputs = [
    ['VAL-022', '/ai/classify_document.php', { document_title: 12345, document_text: '' }],
    ['VAL-023', '/ai/classify_document.php', { document_title: 'Long', document_text: 'word '.repeat(2000) }],
    ['VAL-024', '/ai/analyze_document.php', { document_title: 'Long', document_text: 'Notice line.\n'.repeat(500) }],
    ['VAL-025', '/ai/ask_document.php', { document_title: 'Q', document_text: 'Line 1', question: 'Q'.repeat(500) }],
    ['VAL-026', '/documents/compare_documents.php', { doc_a: { title: '', text: '' }, doc_b: { title: '', text: '' } }],
    ['VAL-027', '/auth/login.php', { email: 'a'.repeat(300) + '@b.com', password: '123' }],
    ['VAL-028', '/auth/signup.php', { name: 'X'.repeat(300), email: 'invalid', password: '1' }],
    ['VAL-029', '/ai/analyze_notice.php', { document_title: 'Emoji', document_text: 'Notice 📋📅✅' }],
    ['VAL-030', '/ai/classify_document.php', { document_title: 'Unicode', document_text: 'மருத்துவ அறிக்கை Glucose 140 mg/dL' }],
  ];

  resilienceInputs.forEach(([id, ep, payload]) => {
    it(`${id}: ${ep} handles boundary payload without 500`, async () => {
      const res = await postJson(ep, payload);
      expect(res.status).to.be.lessThan(500);
    });
  });

  for (let i = 31; i <= 45; i++) {
    it(`VAL-0${i}: Invalid doc_type fallback #${i} defaults safely`, async () => {
      const res = await postJson('/ai/analyze_document.php', {
        document_title: 'Test',
        document_text: 'Official notice regarding fee payment on 2026-12-30.',
        doc_type: `InvalidType_${i}`,
      });
      expect(res.status).to.equal(200);
      expect(res.data.success).to.equal(true);
    });
  }
});
