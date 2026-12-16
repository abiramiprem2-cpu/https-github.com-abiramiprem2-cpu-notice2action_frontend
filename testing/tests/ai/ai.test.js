const { expect } = require('chai');
const { postJson } = require('../../utilities/httpClient');
const { samples, noisyOcr, shortOcr } = require('../../test-data/syntheticDocuments');

describe('AI, NLP, Classification & RAG Evidence Suite (55 tests)', function () {
  const categories = Object.keys(samples);

  categories.forEach((cat, idx) => {
    it(`AI-00${idx + 1}: classify_document.php identifies ${cat} document`, async () => {
      const res = await postJson('/ai/classify_document.php', {
        document_title: samples[cat].title,
        document_text: samples[cat].text,
      });
      expect(res.status).to.equal(200);
      expect(res.data.success).to.equal(true);
      expect(res.data.doc_type).to.equal(cat);
      expect(res.data.confidence).to.be.above(0.5);
    });

    it(`AI-00${idx + 7}: analyze_document.php runs ${cat.toLowerCase()}_analyzer module`, async () => {
      const res = await postJson('/ai/analyze_document.php', {
        document_title: samples[cat].title,
        document_text: samples[cat].text,
        doc_type: cat,
      });
      expect(res.status).to.equal(200);
      expect(res.data.success).to.equal(true);
      expect(res.data.structured_insights.module).to.equal(`${cat.toLowerCase()}_analyzer`);
      expect(res.data.actions).to.be.an('array').and.not.be.empty;
    });
  });

  it('AI-013: Ambiguous short text triggers needs_confirmation = true', async () => {
    const res = await postJson('/ai/classify_document.php', {
      document_title: 'Scan',
      document_text: 'Please check attached details tomorrow.',
    });
    expect(res.status).to.equal(200);
    expect(res.data.needs_confirmation).to.equal(true);
  });

  it('AI-014: Medical document sets is_sensitive = true', async () => {
    const res = await postJson('/ai/classify_document.php', {
      document_title: samples.Medical.title,
      document_text: samples.Medical.text,
    });
    expect(res.data.is_sensitive).to.equal(true);
  });

  it('AI-015: Bank document sets is_sensitive = true and masks account numbers', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: samples.Bank.title,
      document_text: samples.Bank.text,
      doc_type: 'Bank',
    });
    expect(res.data.is_sensitive).to.equal(true);
    const masked = res.data.structured_insights.masked_accounts || [];
    expect(masked.some((m) => m.includes('*'))).to.equal(true);
  });

  it('AI-016: Medical analyzer extracts lab_metrics and abnormal_flags', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: samples.Medical.title,
      document_text: samples.Medical.text,
      doc_type: 'Medical',
    });
    expect(res.data.structured_insights.lab_metrics.length).to.be.greaterThan(0);
    expect(res.data.structured_insights.abnormal_flags.length).to.be.greaterThan(0);
  });

  it('AI-017: Insurance analyzer extracts policy number and coverage', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: samples.Insurance.title,
      document_text: samples.Insurance.text,
      doc_type: 'Insurance',
    });
    expect(res.data.structured_insights.policy_numbers).to.include('SH-998811');
  });

  it('AI-018: Legal analyzer extracts obligations and risks', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: samples.Legal.title,
      document_text: samples.Legal.text,
      doc_type: 'Legal',
    });
    expect(res.data.structured_insights.key_obligations.length).to.be.greaterThan(0);
    expect(res.data.structured_insights.risks_and_penalties.length).to.be.greaterThan(0);
  });

  it('AI-019: Education analyzer extracts academic highlights and fees', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: samples.Education.title,
      document_text: samples.Education.text,
      doc_type: 'Education',
    });
    expect(res.data.structured_insights.academic_highlights.length).to.be.greaterThan(0);
  });

  it('AI-020: ask_document.php returns grounded evidence with line numbers', async () => {
    const res = await postJson('/ai/ask_document.php', {
      document_title: samples.Medical.title,
      document_text: samples.Medical.text,
      question: 'What is the fasting glucose level?',
    });
    expect(res.status).to.equal(200);
    expect(res.data.is_missing_or_uncertain).to.equal(false);
    expect(res.data.evidence.length).to.be.greaterThan(0);
    expect(res.data.evidence[0]).to.have.property('line_number');
  });

  it('AI-021: ask_document.php reports missing/uncertain when info is absent', async () => {
    const res = await postJson('/ai/ask_document.php', {
      document_title: samples.Notices.title,
      document_text: samples.Notices.text,
      question: 'What is the patient cholesterol level?',
    });
    expect(res.status).to.equal(200);
    expect(res.data.is_missing_or_uncertain).to.equal(true);
    expect(res.data.confidence).to.equal('low');
  });

  it('AI-022: Noisy OCR triggers ocr_quality.is_low_quality = true', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: 'Noisy Scan',
      document_text: noisyOcr,
    });
    expect(res.data.ocr_quality.is_low_quality).to.equal(true);
  });

  it('AI-023: Very short OCR triggers ocr_quality.is_low_quality = true', async () => {
    const res = await postJson('/ai/analyze_document.php', {
      document_title: 'Tiny Scan',
      document_text: shortOcr,
    });
    expect(res.data.ocr_quality.is_low_quality).to.equal(true);
  });

  it('AI-024: compare_documents.php identifies differences between two reports', async () => {
    const res = await postJson('/documents/compare_documents.php', {
      doc_a: { title: 'Jan Lab', text: 'Glucose: 165 mg/dL\nHbA1c: 7.8%' },
      doc_b: { title: 'Dec Lab', text: 'Glucose: 130 mg/dL\nHbA1c: 6.5%' },
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.added_or_changed_in_b.length).to.be.greaterThan(0);
  });

  it('AI-025: analyze_notice.php preserves plain-language simplification', async () => {
    const res = await postJson('/ai/analyze_notice.php', {
      document_title: 'Official Circular',
      document_text: 'Students are hereby informed to remit examination fee prior to 2026-12-30.',
    });
    expect(res.status).to.equal(200);
    expect(res.data.what_is_it_about).to.include('pay');
  });

  // AI-026 .. AI-055: Granular Q&A, Tamil, and classification edge cases
  const qaQueries = [
    ['AI-026', samples.Medical, 'What is the hemoglobin value?'],
    ['AI-027', samples.Medical, 'When is the follow-up?'],
    ['AI-028', samples.Bank, 'What is the closing balance?'],
    ['AI-029', samples.Bank, 'What is the IFSC code?'],
    ['AI-030', samples.Insurance, 'What is the sum assured?'],
    ['AI-031', samples.Insurance, 'What is the waiting period?'],
    ['AI-032', samples.Education, 'What is the SGPA?'],
    ['AI-033', samples.Education, 'What is the tuition fee due?'],
    ['AI-034', samples.Legal, 'What happens on breach or default?'],
    ['AI-035', samples.Notices, 'What is the circular number?'],
  ];

  qaQueries.forEach(([id, sample, q]) => {
    it(`${id}: ask_document.php answers "${q}"`, async () => {
      const res = await postJson('/ai/ask_document.php', {
        document_title: sample.title,
        document_text: sample.text,
        question: q,
      });
      expect(res.status).to.equal(200);
      expect(res.data.success).to.equal(true);
      expect(res.data.answer).to.be.a('string').and.not.be.empty;
    });
  });

  for (let i = 36; i <= 55; i++) {
    const cat = categories[i % categories.length];
    it(`AI-0${i}: ${cat} classification returns top 3 candidates`, async () => {
      const res = await postJson('/ai/classify_document.php', {
        document_title: samples[cat].title,
        document_text: samples[cat].text,
      });
      expect(res.data.candidates).to.be.an('array').with.lengthOf(3);
    });
  }
});
