'use strict';

const request = require('supertest');
const app = require('../src/app');
const redis = require('../src/config/redis');
const jwt = require('jsonwebtoken');

// Clear Redis before each test so counts don't bleed between tests
beforeEach(async () => {
  await redis.flushall();
});

// Close Redis connection after all tests
const server = app.listen();
afterAll(async () => {
  await redis.quit();
  server.close();
});

// ─── Test Suite 1: Public Route ───────────────────────────────
describe('Public Route - IP based rate limiting', () => {

  test('should return 200 on normal request', async () => {
    const res = await request(app).get('/api/public');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('✅ Public route hit!');
  });

  test('should return rate limit headers', async () => {
    const res = await request(app).get('/api/public');
    expect(res.headers['x-ratelimit-limit']).toBe('100');
    expect(res.headers['x-ratelimit-remaining']).toBeDefined();
    expect(res.headers['x-ratelimit-reset']).toBeDefined();
  });

  test('should return 429 after 100 requests', async () => {
    // Fire 100 requests
    for (let i = 0; i < 100; i++) {
      await request(app).get('/api/public');
    }
    // 101st should be blocked
    const res = await request(app).get('/api/public');
    expect(res.status).toBe(429);
    expect(res.body.error).toBe('Too Many Requests');
  });

  test('should include retryAfter in 429 response', async () => {
    for (let i = 0; i < 100; i++) {
      await request(app).get('/api/public');
    }
    const res = await request(app).get('/api/public');
    expect(res.body.retryAfter).toBeDefined();
    expect(res.body.retryAfter).toBeGreaterThan(0);
  });

});

// ─── Test Suite 2: Protected Route ───────────────────────────────
describe('Protected Route - API Key rate limiting', () => {

  test('should return 401 without api key', async () => {
    const res = await request(app).get('/api/protected');
    expect(res.status).toBe(401);
  });

  test('should return 200 with valid api key', async () => {
    const res = await request(app)
      .get('/api/protected')
      .set('x-api-key', 'testkey123');
    expect(res.status).toBe(200);
  });

  test('should track api key separately from IP', async () => {
    // Fire 50 requests with api key
    for (let i = 0; i < 50; i++) {
      await request(app)
        .get('/api/protected')
        .set('x-api-key', 'testkey123');
    }
    const res = await request(app)
      .get('/api/protected')
      .set('x-api-key', 'testkey123');
    // remaining should reflect both IP and API key counts
    expect(parseInt(res.headers['x-ratelimit-remaining'])).toBeLessThan(50);
  });

});

// ─── Test Suite 3: Private Route ───────────────────────────────
describe('Private Route - JWT rate limiting', () => {

  const token = jwt.sign({ userId: 99 }, 'supersecretkey123');

  test('should return 401 without token', async () => {
    const res = await request(app).get('/api/private');
    expect(res.status).toBe(401);
  });

  test('should return 200 with valid JWT', async () => {
    const res = await request(app)
      .get('/api/private')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  test('should return 429 after 100 requests with same JWT', async () => {
    for (let i = 0; i < 100; i++) {
      await request(app)
        .get('/api/private')
        .set('Authorization', `Bearer ${token}`);
    }
    const res = await request(app)
      .get('/api/private')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(429);
  });

});