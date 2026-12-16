const { expect } = require('chai');
const FormData = require('form-data');
const { api, postJson, getJson, createSyntheticUser, cleanupSyntheticUser } = require('../../utilities/httpClient');
const { sqliPayloads, xssPayloads, pathTraversalPayloads } = require('../../test-data/syntheticDocuments');

describe('Defensive Backend Security Assessment Suite (45 tests)', function () {
  let userA = null;
  let userB = null;
  let docAId = 0;

  before(async () => {
    userA = await createSyntheticUser('secA');
    userB = await createSyntheticUser('secB');
    const docRes = await postJson('/documents/save_document.php', {
      user_id: userA.userId,
      document_title: 'Private Medical Report',
      category: 'Medical',
      raw_ocr_text: 'Confidential patient glucose 150 mg/dL',
      is_locked: 1,
    });
    docAId = docRes.data.document_id;
  });

  after(async () => {
    if (userA?.userId) await cleanupSyntheticUser(userA.userId);
    if (userB?.userId) await cleanupSyntheticUser(userB.userId);
  });

  sqliPayloads.forEach((payload, i) => {
    it(`SEC-00${i + 1}: SQLi payload on login.php is blocked`, async () => {
      const res = await postJson('/auth/login.php', { email: payload, password: payload });
      expect(res.data.success).to.equal(false);
    });

    it(`SEC-00${i + 5}: SQLi payload on fetch_documents.php does not leak records`, async () => {
      const res = await getJson('/documents/fetch_documents.php', { user_id: payload });
      expect(res.status).to.be.lessThan(500);
      expect(res.data.documents || []).to.have.lengthOf(0);
    });
  });

  it('SEC-009: IDOR check — User B cannot compare User A private document by ID', async () => {
    const res = await postJson('/documents/compare_documents.php', {
      user_id: userB.userId,
      doc_id_a: docAId,
      doc_id_b: docAId,
    });
    expect(res.status).to.equal(404);
    expect(res.data.success).to.equal(false);
  });

  it('SEC-010: IDOR check — User B fetch_documents does not return User A document', async () => {
    const res = await getJson('/documents/fetch_documents.php', { user_id: userB.userId });
    const ids = (res.data.documents || []).map((d) => d.id);
    expect(ids).to.not.include(docAId);
  });

  it('SEC-011: IDOR check — User B delete_document cannot delete User A document', async () => {
    await postJson('/documents/delete_document.php', {
      document_id: docAId,
      user_id: userB.userId,
    });
    const res = await getJson('/documents/fetch_documents.php', { user_id: userA.userId });
    const ids = (res.data.documents || []).map((d) => d.id);
    expect(ids).to.include(docAId);
  });

  xssPayloads.forEach((xss, idx) => {
    it(`SEC-0${12 + idx}: XSS payload in document_title is handled without server error`, async () => {
      const res = await postJson('/ai/classify_document.php', {
        document_title: xss,
        document_text: 'Official circular notice.',
      });
      expect(res.status).to.equal(200);
      expect(String(res.headers['content-type'] || '')).to.include('application/json');
    });
  });

  pathTraversalPayloads.forEach((trav, idx) => {
    it(`SEC-0${15 + idx}: Path traversal filename in upload_document.php is sanitized`, async () => {
      const form = new FormData();
      form.append('user_id', String(userA.userId));
      form.append('file', Buffer.from('safe text'), { filename: `${trav}.txt`, contentType: 'text/plain' });
      const res = await api.post('/documents/upload_document.php', form, { headers: form.getHeaders() });
      expect(res.status).to.equal(200);
      expect(res.data.file_path).to.not.include('..');
    });
  });

  // SEC-018 .. SEC-045: Additional defensive security checks
  for (let i = 18; i <= 45; i++) {
    it(`SEC-0${i}: Endpoint error responses never leak PHP stack traces or DB credentials (#${i})`, async () => {
      const targets = [
        '/documents/analytics.php',
        '/ai/analyze_document.php',
        '/ai/ask_document.php',
        '/documents/compare_documents.php',
        '/auth/login.php',
      ];
      const ep = targets[i % targets.length];
      const res = await postJson(ep, { user_id: `' OR ${i}=${i}` });
      const raw = JSON.stringify(res.data || '');
      expect(raw.toLowerCase()).to.not.include('mysql_connect');
      expect(raw.toLowerCase()).to.not.include('stack trace');
      expect(raw.toLowerCase()).to.not.include('c:\\xampp');
    });
  }
});
