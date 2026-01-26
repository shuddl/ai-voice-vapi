/**
 * AI Voice Receptionist - Main Server
 * Express server handling webhooks from Vapi and Twilio
 */

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const logger = require('./utils/logger');

// Import route handlers
const vapiWebhookRoutes = require('./routes/vapi-webhook');
const twilioRoutes = require('./routes/twilio');
const healthRoutes = require('./routes/health');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());

// Request logging
app.use(morgan('combined', {
  stream: { write: (message) => logger.info(message.trim()) }
}));

// Parse JSON bodies with raw body capture for webhook signature validation
app.use(express.json({
  verify: (req, res, buf) => {
    // Store raw body for webhook signature validation
    req.rawBody = buf.toString();
  }
}));

// Parse URL-encoded bodies (for Twilio webhooks)
app.use(express.urlencoded({ extended: true }));

// Trust proxy (for deployment behind load balancer)
app.set('trust proxy', 1);

// Routes
app.use('/webhook/vapi', vapiWebhookRoutes);
app.use('/webhook/twilio', twilioRoutes);
app.use('/health', healthRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'AI Voice Receptionist',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      vapiWebhook: '/webhook/vapi',
      twilioWebhook: '/webhook/twilio'
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  
  res.status(err.status || 500).json({
    error: err.name || 'Internal Server Error',
    message: process.env.NODE_ENV === 'production' 
      ? 'An unexpected error occurred' 
      : err.message
  });
});

// Start server
const server = app.listen(PORT, () => {
  logger.info(`AI Voice Receptionist server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`Webhook URL: ${process.env.WEBHOOK_BASE_URL || 'http://localhost:' + PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

module.exports = app;
