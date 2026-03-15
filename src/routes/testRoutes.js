'use strict';
const express = require('express');
const router = express.Router();

// Public route — only IP checked
router.get('/public', (req, res) => {
  res.json({
    message: '✅ Public route hit!',
    timestamp: new Date().toISOString(),
  });
});

// API Key protected route
router.get('/protected', (req, res) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) {
    return res.status(401).json({ error: 'Missing x-api-key header' });
  }
  res.json({
    message: '✅ Protected route hit!',
    apiKey,
    timestamp: new Date().toISOString(),
  });
});

// JWT protected route
router.get('/private', (req, res) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }
  res.json({
    message: '✅ Private route hit!',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;