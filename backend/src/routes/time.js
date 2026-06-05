const express = require('express');
const router = express.Router();

// Get current server time
router.get('/current', (req, res) => {
  res.json({
    serverTime: Date.now(),
    timezone: 'Asia/Kolkata',
    iso: new Date().toISOString()
  });
});

// Check if event has started (optional - for validation)
router.get('/event-status', (req, res) => {
  const eventStartTime = new Date('2026-06-07T10:30:00+05:30').getTime();
  const now = Date.now();
  
  res.json({
    hasStarted: now >= eventStartTime,
    serverTime: now,
    eventTime: eventStartTime,
    timeUntilStart: Math.max(0, eventStartTime - now)
  });
});

module.exports = router;