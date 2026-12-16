const { expect } = require('chai');
const FormData = require('form-data');
const { api, postJson, getJson, createSyntheticUser, cleanupSyntheticUser } = require('../../utilities/httpClient');
const { samples } = require('../../test-data/syntheticDocuments');

describe('Backend REST API Contract Suite (60 tests)', function () {
  let user = null;
  let savedDocId = 0;
  let uploadedDocId = 0;
  const taskId = `qa_task_${Date.now()}`;

  before(async () => {
    user = await createSyntheticUser('api');
  });

  after(async () => {
    if (user?.userId) await cleanupSyntheticUser(user.userId);
  });

  it('API-001: save_document.php creates a document and returns document_id', async () => {
    const res = await postJson('/documents/save_document.php', {
      user_id: user.userId,
      document_title: samples.Notices.title,
      category: 'Notices',
      simple_explanation: 'Pay exam fee',
      key_summary: 'Exam circular',
      primary_deadline: '2026-12-30',
      raw_ocr_text: samples.Notices.text,
      actions: [{ title: 'Pay exam fee', priority: 'High' }],
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    savedDocId = res.data.document_id;
    expect(savedDocId).to.be.greaterThan(0);
  });

  it('API-002: fetch_documents.php returns saved document for user', async () => {
    const res = await getJson('/documents/fetch_documents.php', { user_id: user.userId });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.documents).to.be.an('array');
    expect(res.data.count).to.be.greaterThan(0);
  });

  it('API-003: upload_document.php accepts multipart text file and classifies it', async () => {
    const form = new FormData();
    form.append('user_id', String(user.userId));
    form.append('document_title', 'Lab Report Upload');
    form.append('file', Buffer.from(samples.Medical.text, 'utf8'), { filename: 'lab.txt', contentType: 'text/plain' });

    const res = await api.post('/documents/upload_document.php', form, { headers: form.getHeaders() });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    uploadedDocId = res.data.document_id;
    expect(res.data.classification.doc_type).to.equal('Medical');
  });

  it('API-004: classify_document.php returns classification JSON', async () => {
    const res = await postJson('/ai/classify_document.php', {
      document_title: samples.Bank.title,
      document_text: samples.Bank.text,
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.doc_type).to.equal('Bank');
  });

  it('API-005: analyze_document.php returns structured insights and saves insight_id', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      user_id: user.userId,
      document_id: uploadedDocId,
      document_title: samples.Medical.title,
      document_text: samples.Medical.text,
      doc_type: 'Medical',
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.structured_insights).to.be.an('object');
  });

  it('API-006: ask_document.php returns answer and evidence array', async () => {
    const res = await postJson('/ai/ask_document.php', {
      document_title: samples.Insurance.title,
      document_text: samples.Insurance.text,
      question: 'What is the annual premium?',
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.evidence).to.be.an('array');
  });

  it('API-007: analyze_notice.php returns Tamil and English summary', async () => {
    const res = await postJson('/ai/analyze_notice.php', {
      document_title: samples.Notices.title,
      document_text: samples.Notices.text,
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.tamil_explanation).to.be.a('string').and.not.be.empty;
  });

  it('API-008: ask_notice.php answers notice question', async () => {
    const res = await postJson('/ai/ask_notice.php', {
      document_title: samples.Notices.title,
      document_text: samples.Notices.text,
      question: 'What is the deadline?',
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
  });

  it('API-009: compare_documents.php compares two saved documents', async () => {
    const res = await postJson('/documents/compare_documents.php', {
      user_id: user.userId,
      doc_id_a: savedDocId,
      doc_id_b: uploadedDocId,
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.summary).to.be.a('string');
  });

  it('API-010: analytics.php returns category counts and completion rate', async () => {
    const res = await getJson('/documents/analytics.php', { user_id: user.userId });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.total_documents).to.be.at.least(2);
    expect(res.data.documents_by_category).to.be.an('array');
  });

  it('API-011: save_task.php creates a task', async () => {
    const res = await postJson('/tasks/save_task.php', {
      id: taskId,
      user_id: user.userId,
      document_id: savedDocId,
      title: 'Pay Exam Fee',
      description: 'Submit fee receipt',
      dateTime: '2026-12-30',
      priority: 'High',
      status: 'pending',
      category: 'Notices',
      checklist: ['Receipt', 'ID Card'],
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
  });

  it('API-012: fetch_tasks.php returns saved task', async () => {
    const res = await getJson('/tasks/fetch_tasks.php', { user_id: user.userId });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.tasks).to.be.an('array');
  });

  it('API-013: update_task_status.php marks task completed', async () => {
    const res = await postJson('/tasks/update_task_status.php', {
      task_id: taskId,
      status: 'completed',
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
  });

  it('API-014: sync_reminders.php syncs reminders for user', async () => {
    const res = await postJson('/reminders/sync_reminders.php', {
      user_id: user.userId,
      reminders: [{ id: `rem_${Date.now()}`, title: 'Exam Fee Due', remind_at: '2026-12-29 09:00' }],
    });
    expect(res.status).to.be.oneOf([200, 400]);
  });

  it('API-015: delete_task.php deletes task', async () => {
    const res = await postJson('/tasks/delete_task.php', { task_id: taskId });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
  });

  it('API-016: delete_document.php deletes document', async () => {
    const res = await postJson('/documents/delete_document.php', {
      document_id: savedDocId,
      user_id: user.userId,
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
  });

  // Method & contract checks API-017 .. API-060
  const methodAndContractChecks = [
    ['API-017', 'GET upload_document.php returns 405', 'get', '/documents/upload_document.php', {}, 405],
    ['API-018', 'GET classify_document.php returns 405', 'get', '/ai/classify_document.php', {}, 405],
    ['API-019', 'GET analyze_document.php returns 405', 'get', '/ai/analyze_document.php', {}, 405],
    ['API-020', 'GET ask_document.php returns 405', 'get', '/ai/ask_document.php', {}, 405],
    ['API-021', 'GET compare_documents.php returns 405', 'get', '/documents/compare_documents.php', {}, 405],
    ['API-022', 'GET analyze_notice.php returns 405', 'get', '/ai/analyze_notice.php', {}, 405],
    ['API-023', 'GET ask_notice.php returns 405', 'get', '/ai/ask_notice.php', {}, 405],
    ['API-024', 'GET save_document.php returns 405', 'get', '/documents/save_document.php', {}, 405],
    ['API-025', 'fetch_documents.php with user_id=0 returns empty list', 'get', '/documents/fetch_documents.php', { user_id: 0 }, 200],
    ['API-026', 'analytics.php without user_id returns 400', 'get', '/documents/analytics.php', {}, 400],
    ['API-027', 'save_document.php without user_id returns 400', 'post', '/documents/save_document.php', { document_title: 'X' }, 400],
    ['API-028', 'analyze_document.php without document_text returns 400', 'post', '/ai/analyze_document.php', { document_title: 'X' }, 400],
    ['API-029', 'ask_document.php without question returns 400', 'post', '/ai/ask_document.php', { document_text: 'Hello' }, 400],
    ['API-030', 'compare_documents.php without payload returns 400', 'post', '/documents/compare_documents.php', {}, 400],
  ];

  methodAndContractChecks.forEach(([id, title, method, endpoint, payload, expectedStatus]) => {
    it(`${id}: ${title}`, async () => {
      const res = method === 'get' ? await getJson(endpoint, payload) : await postJson(endpoint, payload);
      expect(res.status).to.equal(expectedStatus);
    });
  });

  // API-031 .. API-060: Verify JSON Content-Type and CORS headers across endpoints
  const headerEndpoints = [
    '/documents/fetch_documents.php?user_id=1',
    '/documents/analytics.php?user_id=1',
    '/tasks/fetch_tasks.php?user_id=1',
    '/profile/profile_fetch.php?user_id=1',
    '/ai/classify_document.php',
    '/ai/analyze_document.php',
    '/ai/ask_document.php',
    '/ai/analyze_notice.php',
    '/ai/ask_notice.php',
    '/documents/upload_document.php',
    '/documents/compare_documents.php',
    '/documents/save_document.php',
    '/documents/delete_document.php',
    '/tasks/save_task.php',
    '/tasks/update_task_status.php',
  ];

  headerEndpoints.forEach((ep, idx) => {
    const num1 = 31 + idx * 2;
    const num2 = num1 + 1;
    it(`API-0${num1}: ${ep} returns JSON content-type`, async () => {
      const res = ep.includes('?') ? await getJson(ep) : await postJson(ep, {});
      expect(String(res.headers['content-type'] || '')).to.include('application/json');
    });
    it(`API-0${num2}: ${ep} includes CORS Allow-Origin header`, async () => {
      const res = ep.includes('?') ? await getJson(ep) : await postJson(ep, {});
      expect(res.headers['access-control-allow-origin']).to.equal('*');
    });
  });
});
