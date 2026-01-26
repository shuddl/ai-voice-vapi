/**
 * Twilio Webhook Routes
 * Handles incoming webhooks from Twilio for call routing and events
 */

const express = require('express');
const router = express.Router();
const twilio = require('twilio');
const logger = require('../utils/logger');
const twilioService = require('../services/twilio');
const businessHoursService = require('../services/business-hours');

const VoiceResponse = twilio.twiml.VoiceResponse;

/**
 * Middleware to validate Twilio webhook signatures
 * Prevents webhook spoofing attacks in production
 */
const validateTwilioSignature = (req, res, next) => {
  // Skip validation in non-production environments
  if (process.env.NODE_ENV !== 'production') {
    return next();
  }

  const signature = req.headers['x-twilio-signature'];
  const url = process.env.WEBHOOK_BASE_URL + req.originalUrl;

  if (!signature) {
    logger.warn('Missing Twilio signature header');
    return res.status(403).send('Forbidden');
  }

  if (!twilioService.validateWebhookSignature(signature, url, req.body)) {
    logger.warn('Invalid Twilio webhook signature');
    return res.status(403).send('Forbidden');
  }

  next();
};

// Apply signature validation to all Twilio routes
router.use(validateTwilioSignature);

/**
 * Main voice webhook - handles incoming calls
 * This is the entry point for all inbound calls
 */
router.post('/voice', (req, res) => {
  try {
    const { From, To, CallSid, CallStatus } = req.body;
    
    logger.info(`Incoming call: ${From} -> ${To}`, { callSid: CallSid, status: CallStatus });

    // Get routing decision based on business hours
    const routing = businessHoursService.getRoutingDecision();
    
    logger.info(`Routing decision: ${routing.destination}`, {
      reason: routing.reason,
      currentTime: routing.currentTime,
      timezone: routing.timezone
    });

    const response = new VoiceResponse();

    if (routing.destination === 'human' && routing.forwardTo) {
      // During business hours - forward to human agent
      logger.info(`Forwarding call to: ${routing.forwardTo}`);
      
      response.say({
        voice: 'Polly.Joanna'
      }, 'Thank you for calling. Please hold while we connect you to a team member.');
      
      const dial = response.dial({
        callerId: To,
        timeout: 30,
        action: `${process.env.WEBHOOK_BASE_URL}/webhook/twilio/dial-status`
      });
      dial.number(routing.forwardTo);
      
    } else {
      // After hours - route to AI agent via Vapi
      logger.info('Routing to AI agent');
      
      // Connect to Vapi via SIP
      const dial = response.dial({
        callerId: To,
        timeout: 60,
        action: `${process.env.WEBHOOK_BASE_URL}/webhook/twilio/dial-status`
      });
      
      // Vapi SIP endpoint
      dial.sip({
        username: process.env.VAPI_API_KEY
      }, `sip:${process.env.VAPI_ASSISTANT_ID}@sip.vapi.ai`);
    }

    res.type('text/xml');
    res.send(response.toString());
    
  } catch (error) {
    logger.error('Error handling voice webhook:', error);
    
    // Return a fallback response
    const response = new VoiceResponse();
    response.say({
      voice: 'Polly.Joanna'
    }, 'We apologize, but we are experiencing technical difficulties. Please try your call again later.');
    response.hangup();
    
    res.type('text/xml');
    res.send(response.toString());
  }
});

/**
 * Handle dial status callback
 * Called when a dial attempt completes
 */
router.post('/dial-status', (req, res) => {
  try {
    const { DialCallStatus, CallSid, DialCallSid } = req.body;
    
    logger.info(`Dial status: ${DialCallStatus}`, { 
      callSid: CallSid, 
      dialCallSid: DialCallSid 
    });

    const response = new VoiceResponse();

    // Handle different dial outcomes
    switch (DialCallStatus) {
      case 'completed':
        // Call was answered and completed normally
        logger.info('Call completed successfully');
        break;
        
      case 'busy':
      case 'no-answer':
      case 'failed':
      case 'canceled':
        // Forward to AI if human didn't answer during business hours
        logger.info(`Dial failed (${DialCallStatus}), routing to AI`);
        
        response.say({
          voice: 'Polly.Joanna'
        }, 'Our team is currently unavailable. Let me connect you with our AI assistant who can help collect your information.');
        
        const dial = response.dial({
          timeout: 60
        });
        dial.sip({
          username: process.env.VAPI_API_KEY
        }, `sip:${process.env.VAPI_ASSISTANT_ID}@sip.vapi.ai`);
        break;
        
      default:
        logger.warn(`Unknown dial status: ${DialCallStatus}`);
    }

    res.type('text/xml');
    res.send(response.toString());
    
  } catch (error) {
    logger.error('Error handling dial status:', error);
    
    const response = new VoiceResponse();
    response.hangup();
    
    res.type('text/xml');
    res.send(response.toString());
  }
});

/**
 * Handle call status updates
 */
router.post('/status', (req, res) => {
  try {
    const { CallSid, CallStatus, CallDuration, From, To } = req.body;
    
    logger.info(`Call status update: ${CallStatus}`, {
      callSid: CallSid,
      duration: CallDuration,
      from: From,
      to: To
    });

    // Status updates can be used for analytics and monitoring
    // Possible statuses: queued, ringing, in-progress, completed, busy, failed, no-answer, canceled

    res.status(200).send('OK');
    
  } catch (error) {
    logger.error('Error handling status webhook:', error);
    res.status(200).send('OK');
  }
});

/**
 * Handle recording completion
 */
router.post('/recording', (req, res) => {
  try {
    const { RecordingUrl, RecordingSid, CallSid, RecordingDuration } = req.body;
    
    logger.info('Recording completed', {
      recordingSid: RecordingSid,
      callSid: CallSid,
      duration: RecordingDuration,
      url: RecordingUrl
    });

    // Recording can be processed or stored here
    
    const response = new VoiceResponse();
    response.say({
      voice: 'Polly.Joanna'
    }, 'Thank you for your message. A member of our team will return your call shortly. Goodbye.');
    response.hangup();

    res.type('text/xml');
    res.send(response.toString());
    
  } catch (error) {
    logger.error('Error handling recording webhook:', error);
    
    const response = new VoiceResponse();
    response.hangup();
    
    res.type('text/xml');
    res.send(response.toString());
  }
});

/**
 * Handle transcription completion
 */
router.post('/transcription', (req, res) => {
  try {
    const { TranscriptionText, TranscriptionSid, RecordingSid, CallSid } = req.body;
    
    logger.info('Transcription completed', {
      transcriptionSid: TranscriptionSid,
      recordingSid: RecordingSid,
      callSid: CallSid,
      text: TranscriptionText?.substring(0, 100)
    });

    // Transcription can be processed or stored here
    
    res.status(200).send('OK');
    
  } catch (error) {
    logger.error('Error handling transcription webhook:', error);
    res.status(200).send('OK');
  }
});

/**
 * Get current routing status (for debugging/monitoring)
 */
router.get('/routing-status', (req, res) => {
  try {
    const routing = businessHoursService.getRoutingDecision();
    const config = businessHoursService.getConfiguration();
    
    res.json({
      currentRouting: routing,
      configuration: config
    });
    
  } catch (error) {
    logger.error('Error getting routing status:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
