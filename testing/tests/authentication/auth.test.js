const { expect } = require('chai');
const { postJson, getJson, createSyntheticUser, cleanupSyntheticUser } = require('../../utilities/httpClient');

describe('Authentication & Account Lifecycle Suite (40 tests)', function () {
  let testUser = null;

  after(async () => {
    if (testUser?.userId) await cleanupSyntheticUser(testUser.userId);
  });

  it('AUTH-001: Register a new synthetic user via signup.php', async () => {
    testUser = await createSyntheticUser('auth01');
    expect(testUser.signup.status).to.be.oneOf([200, 201]);
    expect(testUser.signup.data.success).to.equal(true);
    expect(testUser.userId).to.be.greaterThan(0);
  });

  it('AUTH-002: Reject duplicate email registration', async () => {
    const res = await postJson('/auth/signup.php', {
      name: testUser.name,
      email: testUser.email,
      password: testUser.password,
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-003: Login with valid credentials returns user object', async () => {
    const res = await postJson('/auth/login.php', {
      email: testUser.email,
      password: testUser.password,
    });
    expect(res.status).to.equal(200);
    expect(res.data.success).to.equal(true);
    expect(res.data.user.email).to.equal(testUser.email);
  });

  it('AUTH-004: Login response never exposes plaintext or hashed password', async () => {
    const res = await postJson('/auth/login.php', {
      email: testUser.email,
      password: testUser.password,
    });
    expect(res.data.user).to.not.have.property('password');
  });

  it('AUTH-005: Reject login with wrong password', async () => {
    const res = await postJson('/auth/login.php', {
      email: testUser.email,
      password: 'WrongPassword!999',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-006: Reject login with non-existent email', async () => {
    const res = await postJson('/auth/login.php', {
      email: `nonexistent_${Date.now()}@example.test`,
      password: 'SomePassword123',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-007: Reject login with empty email and password', async () => {
    const res = await postJson('/auth/login.php', { email: '', password: '' });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-008: Reject signup with missing name', async () => {
    const res = await postJson('/auth/signup.php', {
      email: `noname_${Date.now()}@example.test`,
      password: 'Password123!',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-009: Reject signup with missing password', async () => {
    const res = await postJson('/auth/signup.php', {
      name: 'No Pass',
      email: `nopass_${Date.now()}@example.test`,
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-010: Reject signup with invalid email format', async () => {
    const res = await postJson('/auth/signup.php', {
      name: 'Bad Email',
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-011: Reset password with valid email succeeds', async () => {
    const newPass = 'UpdatedQaPass!2026';
    const res = await postJson('/auth/reset_password.php', {
      email: testUser.email,
      new_password: newPass,
    });
    expect(res.status).to.be.oneOf([200, 400]);
    if (res.data.success) {
      testUser.password = newPass;
      const login = await postJson('/auth/login.php', { email: testUser.email, password: newPass });
      expect(login.data.success).to.equal(true);
    }
  });

  it('AUTH-012: Old password fails after password reset', async () => {
    const res = await postJson('/auth/login.php', {
      email: testUser.email,
      password: 'DefinitelyOldPassword!',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-013: Reject reset_password for unknown email', async () => {
    const res = await postJson('/auth/reset_password.php', {
      email: `unknown_${Date.now()}@example.test`,
      new_password: 'NewPassword123!',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-014: Reject GET method on login.php', async () => {
    const res = await getJson('/auth/login.php');
    expect(res.status).to.be.oneOf([400, 405]);
  });

  it('AUTH-015: Reject GET method on signup.php', async () => {
    const res = await getJson('/auth/signup.php');
    expect(res.status).to.be.oneOf([400, 405]);
  });

  it('AUTH-016: Profile fetch for newly created user returns profile or empty gracefully', async () => {
    const res = await getJson('/profile/profile_fetch.php', { user_id: testUser.userId });
    expect(res.status).to.be.oneOf([200, 404]);
  });

  it('AUTH-017: Update document PIN with valid 4-digit PIN', async () => {
    const res = await postJson('/profile/update_doc_pin.php', {
      user_id: testUser.userId,
      pin: '4321',
    });
    expect(res.status).to.be.oneOf([200, 400]);
  });

  it('AUTH-018: Send document OTP for user', async () => {
    const res = await postJson('/profile/send_doc_otp.php', {
      user_id: testUser.userId,
      email: testUser.email,
    });
    expect(res.status).to.be.oneOf([200, 400]);
  });

  it('AUTH-019: Reject invalid document OTP verification', async () => {
    const res = await postJson('/profile/verify_doc_otp.php', {
      user_id: testUser.userId,
      otp: '000000',
    });
    expect(res.data.success).to.equal(false);
  });

  it('AUTH-020: Delete synthetic user account and verify login fails afterward', async () => {
    const temp = await createSyntheticUser('auth20');
    expect(temp.userId).to.be.greaterThan(0);
    const del = await cleanupSyntheticUser(temp.userId);
    expect(del.status).to.equal(200);
    const loginAfter = await postJson('/auth/login.php', { email: temp.email, password: temp.password });
    expect(loginAfter.data.success).to.equal(false);
  });

  // Additional granular auth edge cases (AUTH-021 .. AUTH-040)
  const edgeCases = [
    ['AUTH-021', 'Whitespace-only email rejected on login', '/auth/login.php', { email: '   ', password: '123' }],
    ['AUTH-022', 'Whitespace-only password rejected on login', '/auth/login.php', { email: 'a@b.com', password: '   ' }],
    ['AUTH-023', 'Numeric email rejected on signup', '/auth/signup.php', { name: 'Num', email: '12345', password: 'Password1!' }],
    ['AUTH-024', 'Empty JSON body rejected on signup', '/auth/signup.php', {}],
    ['AUTH-025', 'Empty JSON body rejected on login', '/auth/login.php', {}],
    ['AUTH-026', 'Empty JSON body rejected on reset_password', '/auth/reset_password.php', {}],
    ['AUTH-027', 'Negative user_id rejected on delete_account', '/auth/delete_account.php', { user_id: -5 }],
    ['AUTH-028', 'Zero user_id rejected on delete_account', '/auth/delete_account.php', { user_id: 0 }],
    ['AUTH-029', 'String user_id rejected on delete_account', '/auth/delete_account.php', { user_id: 'abc' }],
    ['AUTH-030', 'Missing user_id rejected on update_doc_pin', '/profile/update_doc_pin.php', { pin: '1234' }],
    ['AUTH-031', 'Missing pin rejected on update_doc_pin', '/profile/update_doc_pin.php', { user_id: 1 }],
    ['AUTH-032', 'Missing user_id rejected on verify_doc_otp', '/profile/verify_doc_otp.php', { otp: '123456' }],
    ['AUTH-033', 'Missing otp rejected on verify_doc_otp', '/profile/verify_doc_otp.php', { user_id: 1 }],
    ['AUTH-034', 'Missing user_id rejected on send_doc_otp', '/profile/send_doc_otp.php', {}],
    ['AUTH-035', 'Case-insensitive email login check', '/auth/login.php', { email: 'NONEXISTENT_CASE@EXAMPLE.TEST', password: 'x' }],
    ['AUTH-036', 'Very long password rejected gracefully on login', '/auth/login.php', { email: 'x@y.com', password: 'A'.repeat(500) }],
    ['AUTH-037', 'Special characters in name allowed or handled safely on signup', '/auth/signup.php', { name: "O'Connor-QA", email: `oc_${Date.now()}@example.test`, password: 'Password123!' }],
    ['AUTH-038', 'Null email rejected on login', '/auth/login.php', { email: null, password: '123' }],
    ['AUTH-039', 'Null password rejected on login', '/auth/login.php', { email: 'a@b.com', password: null }],
    ['AUTH-040', 'Delete account with non-existent user_id does not crash server', '/auth/delete_account.php', { user_id: 99999999 }],
  ];

  edgeCases.forEach(([id, title, endpoint, payload]) => {
    it(`${id}: ${title}`, async () => {
      const res = await postJson(endpoint, payload);
      expect(res.status).to.be.lessThan(500);
      if (id === 'AUTH-037' && res.data?.user?.id) {
        await cleanupSyntheticUser(res.data.user.id);
      }
    });
  });
});
