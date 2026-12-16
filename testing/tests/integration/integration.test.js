const { expect } = require('chai');
const FormData = require('form-data');
const { api, postJson, getJson, createSyntheticUser, cleanupSyntheticUser } = require('../../utilities/httpClient');
const { query, closePool } = require('../../utilities/dbClient');
const { samples } = require('../../test-data/syntheticDocuments');

describe('Cross-Platform Full-Stack Integration Suite (35 tests)', function () {
  let user = null;
  let doc1Id = 0;
  let doc2Id = 0;
  const taskId = `int_task_${Date.now()}`;

  before(async () => {
    user = await createSyntheticUser('int');
  });

  after(async () => {
    if (user?.userId) await cleanupSyntheticUser(user.userId);
    await closePool();
  });

  it('INT-001: Signup + Login + Profile fetch end-to-end', async () => {
    expect(user.userId).to.be.greaterThan(0);
    const prof = await getJson('/profile/profile_fetch.php', { user_id: user.userId });
    expect(prof.status).to.be.oneOf([200, 404]);
  });

  it('INT-002: Upload Medical TXT -> OCR -> Classify -> DB persistence', async () => {
    const form = new FormData();
    form.append('user_id', String(user.userId));
    form.append('file', Buffer.from(samples.Medical.text, 'utf8'), { filename: 'medical.txt', contentType: 'text/plain' });
    const res = await api.post('/documents/upload_document.php', form, { headers: form.getHeaders() });
    expect(res.status).to.equal(200);
    doc1Id = res.data.document_id;
    const rows = await query('SELECT category, is_locked FROM documents WHERE id = ?', [doc1Id]);
    expect(rows[0].category).to.equal('Medical');
    expect(rows[0].is_locked).to.equal(1);
  });

  it('INT-003: Analyze Medical document -> persists document_insights in MySQL', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      user_id: user.userId,
      document_id: doc1Id,
      document_title: samples.Medical.title,
      document_text: samples.Medical.text,
      doc_type: 'Medical',
    });
    expect(res.data.insight_id).to.be.greaterThan(0);
    const rows = await query('SELECT doc_type, is_sensitive FROM document_insights WHERE id = ?', [res.data.insight_id]);
    expect(rows[0].doc_type).to.equal('Medical');
    expect(rows[0].is_sensitive).to.equal(1);
  });

  it('INT-004: Upload second document (Bank) -> Compare with first -> Analytics reflects both', async () => {
    const form = new FormData();
    form.append('user_id', String(user.userId));
    form.append('file', Buffer.from(samples.Bank.text, 'utf8'), { filename: 'bank.txt', contentType: 'text/plain' });
    const up = await api.post('/documents/upload_document.php', form, { headers: form.getHeaders() });
    doc2Id = up.data.document_id;

    const cmp = await postJson('/documents/compare_documents.php', {
      user_id: user.userId,
      doc_id_a: doc1Id,
      doc_id_b: doc2Id,
    });
    expect(cmp.data.success).to.equal(true);

    const analytics = await getJson('/documents/analytics.php', { user_id: user.userId });
    expect(analytics.data.total_documents).to.be.at.least(2);
    expect(analytics.data.sensitive_or_locked_documents).to.be.at.least(2);
  });

  it('INT-005: Create task from analysis -> update status -> analytics completion_rate updates', async () => {
    await postJson('/tasks/save_task.php', {
      id: taskId,
      user_id: user.userId,
      document_id: doc1Id,
      title: 'Consult Physician',
      description: 'Follow-up glucose test',
      dateTime: '2026-12-22',
      priority: 'High',
      status: 'pending',
      category: 'Medical',
      checklist: [],
    });
    await postJson('/tasks/update_task_status.php', { task_id: taskId, status: 'completed' });
    const analytics = await getJson('/documents/analytics.php', { user_id: user.userId });
    expect(analytics.data.total_tasks).to.be.at.least(1);
    expect(analytics.data.completed_tasks).to.be.at.least(1);
  });

  // INT-006 .. INT-035: End-to-end category pipelines & cleanup verification
  const domains = Object.keys(samples);
  domains.forEach((cat, idx) => {
    const base = 6 + idx * 5;
    it(`INT-0${String(base).padStart(2, '0')}: ${cat} E2E save_document`, async () => {
      const res = await postJson('/documents/save_document.php', {
        user_id: user.userId,
        document_title: samples[cat].title,
        category: cat,
        raw_ocr_text: samples[cat].text,
      });
      expect(res.data.success).to.equal(true);
    });
    it(`INT-0${String(base + 1).padStart(2, '0')}: ${cat} E2E classify`, async () => {
      const res = await postJson('/ai/classify_document.php', {
        document_title: samples[cat].title,
        document_text: samples[cat].text,
      });
      expect(res.data.doc_type).to.equal(cat);
    });
    it(`INT-0${String(base + 2).padStart(2, '0')}: ${cat} E2E analyze_document`, async () => {
      const res = await postJson('/ai/analyze_document.php', {
        user_id: user.userId,
        document_title: samples[cat].title,
        document_text: samples[cat].text,
        doc_type: cat,
      });
      expect(res.data.doc_type).to.equal(cat);
    });
    it(`INT-0${String(base + 3).padStart(2, '0')}: ${cat} E2E ask_document`, async () => {
      const res = await postJson('/ai/ask_document.php', {
        document_title: samples[cat].title,
        document_text: samples[cat].text,
        question: 'Summarize key dates or amounts',
      });
      expect(res.data.success).to.equal(true);
    });
    it(`INT-0${String(base + 4).padStart(2, '0')}: ${cat} E2E fetch_documents includes saved doc`, async () => {
      const res = await getJson('/documents/fetch_documents.php', { user_id: user.userId });
      expect(res.data.documents.some((d) => d.category === cat)).to.equal(true);
    });
  });
});
