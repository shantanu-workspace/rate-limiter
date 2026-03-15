require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const express = require('express');
const rateLimiter = require('./middleware/rateLimiter');
const testRoutes = require('./routes/testRoutes');

const app = express();

app.use(express.json());

// Apply rate limiter globally to all routes
app.use(rateLimiter);

// Routes
app.use('/api', testRoutes);

// Health check (no rate limit needed but still applied)
app.get('/', (req, res) => {
  res.json({ message: '🚀 Rate Limiter API is running!' });
});

const PORT = process.env.PORT;

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});

module.exports = app;