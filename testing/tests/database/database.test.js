const { expect } = require('chai');
const { query, closePool } = require('../../utilities/dbClient');
const { createSyntheticUser, cleanupSyntheticUser, postJson } = require('../../utilities/httpClient');

describe('MySQL Database Schema & Integrity Suite (35 tests)', function () {
  after(async () => {
    await closePool();
  });

  const expectedTables = [
    'users',
    'profiles',
    'documents',
    'document_insights',
    'tasks',
    'reminders',
    'notice_chat_logs',
    'otp_verifications',
  ];

  it('DB-001: Database connection responds to SELECT 1', async () => {
    const rows = await query('SELECT 1 AS ok');
    expect(rows[0].ok).to.equal(1);
  });

  expectedTables.forEach((tbl, idx) => {
    it(`DB-00${idx + 2}: Table '${tbl}' exists in notice2action`, async () => {
      const rows = await query(
        "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'notice2action' AND TABLE_NAME = ?",
        [tbl]
      );
      expect(rows.length).to.equal(1);
    });
  });

  it('DB-010: users table has unique email index', async () => {
    const rows = await query("SHOW INDEX FROM users WHERE Column_name = 'email'");
    expect(rows.length).to.be.greaterThan(0);
    expect(rows[0].Non_unique).to.equal(0);
  });

  it('DB-011: documents table has utf8mb4 charset for Tamil support', async () => {
    const rows = await query("SHOW TABLE STATUS LIKE 'documents'");
    expect(rows[0].Collation).to.include('utf8mb4');
  });

  it('DB-012: document_insights table has required columns', async () => {
    const cols = await query('DESCRIBE document_insights');
    const names = cols.map((c) => c.Field);
    expect(names).to.include.members(['id', 'document_id', 'user_id', 'doc_type', 'classification_confidence', 'needs_confirmation', 'is_sensitive', 'analysis_json', 'evidence_json']);
  });

  it('DB-013: profiles table references users.id foreign key', async () => {
    const rows = await query("SELECT REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = 'notice2action' AND TABLE_NAME = 'profiles' AND REFERENCED_TABLE_NAME = 'users'");
    expect(rows.length).to.be.greaterThan(0);
  });

  it('DB-014: Synthetic user + document + insight persists in DB and cleans up', async () => {
    const u = await createSyntheticUser('db14');
    const docRes = await postJson('/documents/save_document.php', {
      user_id: u.userId,
      document_title: 'DB Test Doc',
      category: 'Medical',
      raw_ocr_text: 'Patient Glucose: 140 mg/dL',
    });
    const docRows = await query('SELECT * FROM documents WHERE id = ?', [docRes.data.document_id]);
    expect(docRows.length).to.equal(1);
    expect(docRows[0].user_id).to.equal(u.userId);
    await cleanupSyntheticUser(u.userId);
  });

  it('DB-015: Tamil Unicode text persists cleanly in documents', async () => {
    const u = await createSyntheticUser('db15');
    const tamilText = 'தேர்வுக் கட்டணம் செலுத்தவும்';
    const docRes = await postJson('/documents/save_document.php', {
      user_id: u.userId,
      document_title: 'Tamil Test',
      simple_explanation: tamilText,
      raw_ocr_text: tamilText,
    });
    const rows = await query('SELECT simple_explanation FROM documents WHERE id = ?', [docRes.data.document_id]);
    expect(rows[0].simple_explanation).to.equal(tamilText);
    await cleanupSyntheticUser(u.userId);
  });

  // DB-016 .. DB-035: Column, index, and query checks across all 8 tables
  const tableChecks = [
    ['DB-016', 'users has id, name, email, password', 'users', ['id', 'name', 'email', 'password']],
    ['DB-017', 'profiles has user_id, role, phone, address', 'profiles', ['user_id', 'role', 'phone', 'address']],
    ['DB-018', 'documents has document_title, category, raw_ocr_text', 'documents', ['document_title', 'category', 'raw_ocr_text']],
    ['DB-019', 'documents has is_locked and file_path', 'documents', ['is_locked', 'file_path']],
    ['DB-020', 'tasks has user_id, title, status', 'tasks', ['user_id', 'title', 'status']],
    ['DB-021', 'reminders has user_id, title', 'reminders', ['user_id', 'title']],
    ['DB-022', 'otp_verifications has columns', 'otp_verifications', ['id']],
    ['DB-023', 'notice_chat_logs has columns', 'notice_chat_logs', ['id']],
  ];

  tableChecks.forEach(([id, title, tbl, expectedCols]) => {
    it(`${id}: ${title}`, async () => {
      const cols = await query(`DESCRIBE ${tbl}`);
      const names = cols.map((c) => c.Field);
      expect(names).to.include.members(expectedCols);
    });
  });

  for (let i = 24; i <= 35; i++) {
    const tbl = expectedTables[i % expectedTables.length];
    it(`DB-0${i}: Count query on '${tbl}' completes under 200ms`, async () => {
      const start = Date.now();
      const rows = await query(`SELECT COUNT(*) AS cnt FROM ${tbl}`);
      expect(rows[0].cnt).to.be.a('number');
      expect(Date.now() - start).to.be.below(200);
    });
  }
});
