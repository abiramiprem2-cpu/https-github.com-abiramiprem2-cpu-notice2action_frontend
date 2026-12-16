const { expect } = require('chai');
const { postJson, getJson } = require('../../utilities/httpClient');
const { samples } = require('../../test-data/syntheticDocuments');

describe('Reliability & Recovery Testing Suite (25 tests)', function () {
  it('REL-001: 10 concurrent classify_document requests succeed without errors', async () => {
    const calls = Array.from({ length: 10 }, () =>
      postJson('/ai/classify_document.php', {
        document_title: samples.Medical.title,
        document_text: samples.Medical.text,
      })
    );
    const results = await Promise.all(calls);
    results.forEach((r) => {
      expect(r.status).to.equal(200);
      expect(r.data.success).to.equal(true);
    });
  });

  it('REL-002: 10 concurrent analytics.php requests succeed consistently', async () => {
    const calls = Array.from({ length: 10 }, () => getJson('/documents/analytics.php', { user_id: 1 }));
    const results = await Promise.all(calls);
    results.forEach((r) => {
      expect(r.status).to.equal(200);
      expect(r.data.success).to.equal(true);
    });
  });

  it('REL-003: Repeated delete_document calls are idempotent', async () => {
    const r1 = await postJson('/documents/delete_document.php', { document_id: 9999999, user_id: 1 });
    const r2 = await postJson('/documents/delete_document.php', { document_id: 9999999, user_id: 1 });
    expect(r1.status).to.equal(200);
    expect(r2.status).to.equal(200);
  });

  for (let i = 4; i <= 25; i++) {
    it(`REL-0${String(i).padStart(2, '0')}: Graceful recovery on degraded/partial OCR input #${i}`, async () => {
      const res = await postJson('/ai/analyze_document.php', {
        document_title: `Partial_${i}`,
        document_text: `Fragment ${i}: ... --- === Page 1`,
      });
      expect(res.status).to.equal(200);
      expect(res.data.success).to.equal(true);
    });
  }
});
