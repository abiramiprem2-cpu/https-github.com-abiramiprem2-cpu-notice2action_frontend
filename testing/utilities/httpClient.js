const axios = require('axios');
const env = require('../config/env');

const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  validateStatus: () => true,
});

async function postJson(path, body = {}, headers = {}) {
  const start = Date.now();
  const res = await api.post(path, body, {
    headers: { 'Content-Type': 'application/json', ...headers },
  });
  return { status: res.status, data: res.data, headers: res.headers, durationMs: Date.now() - start };
}

async function getJson(path, params = {}, headers = {}) {
  const start = Date.now();
  const res = await api.get(path, { params, headers });
  return { status: res.status, data: res.data, headers: res.headers, durationMs: Date.now() - start };
}

async function createSyntheticUser(prefix = 'qa_user') {
  const unique = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const email = `${prefix}_${unique}@example.test`;
  const password = `QaPass!${unique.slice(-4)}`;
  const name = `QA ${prefix} ${unique.slice(-4)}`;

  const signup = await postJson('/auth/signup.php', { name, email, password });
  const login = await postJson('/auth/login.php', { email, password });
  const userId = login.data?.user?.id || signup.data?.user?.id || signup.data?.user_id || 0;
  return { userId, name, email, password, signup, login };
}

async function cleanupSyntheticUser(userId) {
  if (!userId || userId <= 0) return null;
  return postJson('/auth/delete_account.php', { user_id: userId });
}

module.exports = {
  api,
  postJson,
  getJson,
  createSyntheticUser,
  cleanupSyntheticUser,
};
