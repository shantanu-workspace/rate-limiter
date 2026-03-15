'use strict';

const redis = require('../config/redis');
const jwt = require('jsonwebtoken');

const WINDOW_SIZE_IN_SECONDS = 60;
const MAX_REQUESTS = 100;

function getIdentifiers(req) {
  const identifiers = [];

  const ip = req.ip || req.socket.remoteAddress;
  if (ip) identifiers.push(`ip:${ip}`);

  const apiKey = req.headers['x-api-key'];
  if (apiKey) identifiers.push(`apikey:${apiKey}`);

  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded && decoded.userId) identifiers.push(`user:${decoded.userId}`);
    } catch (err) {
      // Invalid token — skip
    }
  }

  return identifiers;
}

const rateLimiter = async function rateLimiter(req, res, next) {
  const identifiers = getIdentifiers(req);

  for (const key of identifiers) {
    const redisKey = `rate_limit:${key}`;

    const current = await redis.incr(redisKey);

    if (current === 1) {
      await redis.expire(redisKey, WINDOW_SIZE_IN_SECONDS);
    }

    const ttl = await redis.ttl(redisKey);

    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, MAX_REQUESTS - current));
    res.setHeader('X-RateLimit-Reset', ttl);

    if (current > MAX_REQUESTS) {
      return res.status(429).json({
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Try again in ${ttl} seconds.`,
        retryAfter: ttl,
      });
    }
  }

  next();
};

module.exports = rateLimiter;