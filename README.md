# 🚦 API Rate Limiter

A production-ready API Rate Limiter built with Node.js, Express, and Redis.
Limits how often users can call your API using the Fixed Window algorithm —
tracking requests by IP address, API Key, and JWT user ID.

---

## 📌 What is this project?

In real-world applications, APIs need to be protected from:
- Abuse and spam
- DDoS attacks
- Accidental infinite loops from clients

This project implements a **middleware** that sits in front of your routes and
blocks users who exceed **100 requests per minute** — returning a `429 Too Many Requests` response.

---

## 🧠 Algorithm — Fixed Window

Each user gets a **60-second window**. Inside that window, they can make up to 100 requests.
```
Window starts (60 seconds)
│
├── Request 1   → count = 1    ✅ allowed
├── Request 2   → count = 2    ✅ allowed
├── ...
├── Request 100 → count = 100  ✅ allowed
├── Request 101 → count = 101  ❌ blocked (429)
│
└── After 60s → counter resets → fresh window
```

**Why Fixed Window?**
Simple to implement and understand. The counter is just a number stored in Redis
that auto-deletes after 60 seconds.

---

## ⚡ Why Redis?

Redis is an **in-memory database** — it stores data in RAM instead of disk,
making it microsecond-fast for read/write operations.

We use Redis to store a counter per user:
```
rate_limit:ip:::1          → 45
rate_limit:apikey:abc123   → 12
rate_limit:user:42         → 78
```

Each key automatically expires after 60 seconds — no manual cleanup needed.

**Why not just use Node.js memory?**
If you run multiple servers, each server would have its own counter.
Redis sits outside your app so **all servers share the same counter**.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Node.js + Express | Server and middleware |
| Redis (via ioredis) | storing and incrementing request counters |
| JWT (jsonwebtoken) | Decoding user identity from Authorization header |
| dotenv | Managing environment variables |
| Jest + Supertest | Automated testing |

---

## 📁 Project Structure
```
rate-limiter/
├── src/
│   ├── middleware/
│   │   └── rateLimiter.js      # Core rate limiting middleware
│   ├── routes/
│   │   └── testRoutes.js       # Test endpoints
│   ├── config/
│   │   └── redis.js            # Redis connection
│   └── app.js                  # Express app
├── tests/
│   └── rateLimiter.test.js     # Automated Jest tests
├── .env.example
└── package.json
```

---

## 🔍 How it works

Every incoming request passes through the `rateLimiter` middleware before
reaching any route. The middleware:

1. **Identifies the user** from 3 possible sources:
   - IP address (always present)
   - `x-api-key` header (if provided)
   - `Authorization: Bearer <token>` header (if provided)

2. **Checks Redis** for each identifier — increments the counter by 1

3. **Blocks with 429** if any identifier exceeds 100 requests in the current window

4. **Passes through** with `next()` if all identifiers are within limit

---

## 🚏 API Routes

| Route | Auth Required | Identifiers Tracked |
|---|---|---|
| `GET /` | None | IP |
| `GET /api/public` | None | IP |
| `GET /api/protected` | `x-api-key` header | IP + API Key |
| `GET /api/private` | `Authorization` JWT | IP + API Key + JWT |

---

## 📦 Response Headers

Every response includes these headers:
```
X-RateLimit-Limit: 100        → max requests allowed
X-RateLimit-Remaining: 95     → requests left in current window
X-RateLimit-Reset: 45         → seconds until window resets
```

---

## ❌ Rate Limited Response (429)
```json
{
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Try again in 45 seconds.",
  "retryAfter": 45
}
```

---

## 🧪 Testing — Jest

We use **Jest** + **Supertest** for automated testing.

Jest is a testing framework that automatically checks if your code works correctly.
Instead of manually testing in Postman every time, Jest runs all scenarios in milliseconds.
```bash
npm test
```

### Test Coverage

| Suite | Tests |
|---|---|
| Public Route | 200 on normal request, rate limit headers, 429 after 100 requests, retryAfter in response |
| Protected Route | 401 without API key, 200 with valid API key, API key tracked separately |
| Private Route | 401 without token, 200 with valid JWT, 429 after 100 JWT requests |

**10/10 tests passing ✅**

---

## 🚀 Getting Started

### Prerequisites
- Node.js
- Docker (for Redis)

### 1. Clone the repo
```bash
git clone https://github.com/shantanu-workspace/rate-limiter.git
cd rate-limiter
```

### 2. Install dependencies
```bash
npm install
```

### 3. Start Redis
```bash
docker run --name redis-rate-limiter -p 6379:6379 -d redis:alpine
```

### 4. Setup environment variables
```bash
cp .env.example .env
```
Fill in your values in `.env`.

### 5. Start the server
```bash
npm start
```

### 6. Run tests
```bash
npm test
```

---

## 📝 Environment Variables
```
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
JWT_SECRET=your_secret_key
PORT=3000
```
