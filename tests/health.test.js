/**
 * Health Endpoint Tests
 */

const request = require('supertest');

// Mock environment variables
process.env.VAPI_API_KEY = 'test_vapi_key';
process.env.VAPI_ASSISTANT_ID = 'test_assistant_id';
process.env.TWILIO_ACCOUNT_SID = 'test_twilio_sid';
process.env.TWILIO_AUTH_TOKEN = 'test_twilio_token';
process.env.TWILIO_PHONE_NUMBER = '+15551234567';
process.env.HUBSPOT_ACCESS_TOKEN = 'test_hubspot_token';
process.env.WEBHOOK_BASE_URL = 'http://localhost:3000';
process.env.FORWARD_PHONE_NUMBER = '+15559876543';
process.env.COMPANY_NAME = 'Test Auto Transport';

const app = require('../src/server');

describe('Health Endpoints', () => {
  describe('GET /health', () => {
    it('should return healthy status', async () => {
      const response = await request(app)
        .get('/health')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
    });
  });

  describe('GET /health/detailed', () => {
    it('should return detailed health information', async () => {
      const response = await request(app)
        .get('/health/detailed')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('services');
      expect(response.body.services).toHaveProperty('vapi');
      expect(response.body.services).toHaveProperty('twilio');
      expect(response.body.services).toHaveProperty('hubspot');
    });
  });

  describe('GET /health/live', () => {
    it('should return alive status', async () => {
      const response = await request(app)
        .get('/health/live')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('alive', true);
    });
  });

  describe('GET /health/ready', () => {
    it('should return ready status when configured', async () => {
      const response = await request(app)
        .get('/health/ready')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('ready', true);
    });
  });
});

describe('Root Endpoint', () => {
  describe('GET /', () => {
    it('should return service information', async () => {
      const response = await request(app)
        .get('/')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toHaveProperty('name', 'AI Voice Receptionist');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('status', 'running');
      expect(response.body).toHaveProperty('endpoints');
    });
  });
});

describe('404 Handler', () => {
  it('should return 404 for unknown routes', async () => {
    const response = await request(app)
      .get('/unknown-route')
      .expect('Content-Type', /json/)
      .expect(404);

    expect(response.body).toHaveProperty('error', 'Not Found');
  });
});
