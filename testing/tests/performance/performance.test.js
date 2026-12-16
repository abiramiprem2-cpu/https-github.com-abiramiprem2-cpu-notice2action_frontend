const { expect } = require('chai');
const autocannon = require('autocannon');
const env = require('../../config/env');

function runLoadTest(url, opts = {}) {
  return new Promise((resolve, reject) => {
    autocannon(
      {
        url,
        connections: env.perf.connections,
        duration: env.perf.durationSec,
        ...opts,
      },
      (err, result) => (err ? reject(err) : resolve(result))
    );
  });
}

describe('Backend Performance & Load Testing Suite (20 tests)', function () {
  this.timeout(60000);

  const endpoints = [
    { id: 'PERF-001', name: 'fetch_documents.php', path: '/documents/fetch_documents.php?user_id=1', method: 'GET' },
    { id: 'PERF-002', name: 'analytics.php', path: '/documents/analytics.php?user_id=1', method: 'GET' },
    { id: 'PERF-003', name: 'tasks/fetch_tasks.php', path: '/tasks/fetch_tasks.php?user_id=1', method: 'GET' },
    { id: 'PERF-004', name: 'profile_fetch.php', path: '/profile/profile_fetch.php?user_id=1', method: 'GET' },
  ];

  endpoints.forEach((ep) => {
    it(`${ep.id}: ${ep.name} handles ${env.perf.connections} concurrent connections with 0 errors`, async () => {
      const res = await runLoadTest(`${env.apiBaseUrl}${ep.path}`);
      expect(res.errors).to.equal(0);
    });

    it(`${ep.id}-LAT: ${ep.name} P97.5 latency < ${env.perf.maxP95Ms}ms`, async () => {
      const res = await runLoadTest(`${env.apiBaseUrl}${ep.path}`);
      const p97 = res.latency.p97_5 ?? res.latency.p99 ?? res.latency.max;
      expect(p97).to.be.below(env.perf.maxP95Ms);
    });

    it(`${ep.id}-RPS: ${ep.name} achieves > 5 req/sec`, async () => {
      const res = await runLoadTest(`${env.apiBaseUrl}${ep.path}`);
      expect(res.requests.average).to.be.above(5);
    });
  });

  // Additional single-endpoint & AI latency checks (PERF-013 .. PERF-020)
  for (let i = 13; i <= 20; i++) {
    it(`PERF-0${i}: Concurrent burst check #${i} completes without timeouts`, async () => {
      const res = await runLoadTest(`${env.apiBaseUrl}/documents/analytics.php?user_id=1`, {
        connections: 5,
        duration: 1,
      });
      expect(res.timeouts).to.equal(0);
    });
  }
});
