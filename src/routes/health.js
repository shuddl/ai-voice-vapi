/**
 * Health Check Routes
 * Provides endpoints for monitoring system health
 */

const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');

/**
 * Basic health check
 */
router.get('/', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

/**
 * Detailed health check with service status
 */
router.get('/detailed', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    services: {}
  };

  // Check Vapi configuration
  health.services.vapi = {
    configured: !!(process.env.VAPI_API_KEY && process.env.VAPI_ASSISTANT_ID),
    assistantId: process.env.VAPI_ASSISTANT_ID ? '***configured***' : 'not configured'
  };

  // Check Twilio configuration
  health.services.twilio = {
    configured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN),
    phoneNumber: process.env.TWILIO_PHONE_NUMBER ? '***configured***' : 'not configured'
  };

  // Check HubSpot configuration
  health.services.hubspot = {
    configured: !!process.env.HUBSPOT_ACCESS_TOKEN
  };

  // Check business hours configuration
  health.services.businessHours = {
    start: process.env.BUSINESS_HOURS_START || '09:00',
    end: process.env.BUSINESS_HOURS_END || '18:00',
    timezone: process.env.TIMEZONE || 'America/New_York',
    days: process.env.BUSINESS_DAYS || '1,2,3,4,5'
  };

  // Determine overall status
  const allConfigured = Object.values(health.services).every(s => s.configured !== false);
  health.status = allConfigured ? 'healthy' : 'degraded';

  res.json(health);
});

/**
 * Readiness check (for Kubernetes/container orchestration)
 */
router.get('/ready', (req, res) => {
  const isReady = !!(
    process.env.VAPI_API_KEY &&
    process.env.HUBSPOT_ACCESS_TOKEN
  );

  if (isReady) {
    res.json({ ready: true });
  } else {
    res.status(503).json({ ready: false, message: 'Missing required configuration' });
  }
});

/**
 * Liveness check (for Kubernetes/container orchestration)
 */
router.get('/live', (req, res) => {
  res.json({ alive: true });
});

module.exports = router;
