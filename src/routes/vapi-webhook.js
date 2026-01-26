/**
 * Vapi Webhook Routes
 * Handles incoming webhooks from Vapi for call events
 */

const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');
const hubspotService = require('../services/hubspot');

/**
 * Main webhook endpoint for Vapi events
 * Receives: end-of-call-report, status-update, transcript, function-call, etc.
 */
router.post('/', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      logger.warn('Received webhook without message type');
      return res.status(200).json({ success: true });
    }

    logger.info(`Received Vapi webhook: ${message.type}`);

    switch (message.type) {
      case 'end-of-call-report':
        await handleEndOfCallReport(message);
        break;
      
      case 'status-update':
        await handleStatusUpdate(message);
        break;
      
      case 'transcript':
        await handleTranscript(message);
        break;
      
      case 'function-call':
        return handleFunctionCall(message, res);
      
      case 'assistant-request':
        return handleAssistantRequest(req.body, res);
      
      default:
        logger.debug(`Unhandled webhook type: ${message.type}`);
    }

    res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Error processing Vapi webhook:', error);
    // Return 200 to prevent Vapi from retrying
    res.status(200).json({ success: false, error: error.message });
  }
});

/**
 * Handle end-of-call report
 * This is the main event for processing completed calls
 */
async function handleEndOfCallReport(message) {
  logger.info('Processing end-of-call report...');
  
  const {
    call,
    transcript,
    summary,
    recordingUrl,
    structuredData,
    analysis
  } = message;

  if (!call) {
    logger.warn('End-of-call report missing call data');
    return;
  }

  // Extract caller phone number
  const callerPhone = call.customer?.number || call.phoneNumber?.number;
  
  if (!callerPhone) {
    logger.warn('No caller phone number found in call data');
    return;
  }

  logger.info(`Processing call from: ${callerPhone}`);

  // Prepare contact data from structured data extraction
  const contactData = {
    phone: callerPhone,
    firstName: '',
    lastName: '',
    email: structuredData?.caller_email || '',
    pickupZip: structuredData?.pickup_zip || '',
    dropoffZip: structuredData?.dropoff_zip || '',
    vehicleYear: structuredData?.vehicle_year || '',
    vehicleMake: structuredData?.vehicle_make || '',
    vehicleModel: structuredData?.vehicle_model || '',
    transportType: structuredData?.transport_type || '',
    pickupTimeframe: structuredData?.pickup_timeframe || '',
    additionalNotes: structuredData?.additional_notes || ''
  };

  // Parse caller name
  if (structuredData?.caller_name) {
    const nameParts = structuredData.caller_name.trim().split(' ');
    contactData.firstName = nameParts[0] || '';
    contactData.lastName = nameParts.slice(1).join(' ') || '';
  }

  // Prepare call data
  const callData = {
    callId: call.id,
    duration: call.endedAt && call.startedAt 
      ? Math.round((new Date(call.endedAt) - new Date(call.startedAt)) / 1000) * 1000
      : 0,
    recordingUrl: recordingUrl || call.recordingUrl || '',
    transcript: formatTranscript(transcript),
    summary: summary || '',
    status: call.endedReason === 'customer-ended-call' ? 'COMPLETED' : 'COMPLETED',
    startedAt: call.startedAt,
    endedAt: call.endedAt,
    structuredData: structuredData,
    successEvaluation: analysis?.successEvaluation
  };

  try {
    // Create or update contact in HubSpot
    const contact = await hubspotService.createOrUpdateContact(contactData);
    logger.info(`Contact processed: ${contact.id}`);

    // Log the call in HubSpot
    const callEngagement = await hubspotService.logCall(contact.id, callData, contactData);
    logger.info(`Call logged: ${callEngagement.id}`);

    logger.info('End-of-call report processed successfully');
  } catch (error) {
    logger.error('Error processing end-of-call report in HubSpot:', error);
    throw error;
  }
}

/**
 * Handle status updates during calls
 */
async function handleStatusUpdate(message) {
  const { status, call } = message;
  logger.info(`Call status update: ${status}`, { callId: call?.id });
  
  // Status updates can be used for real-time monitoring
  // Possible statuses: queued, ringing, in-progress, forwarding, ended
}

/**
 * Handle real-time transcript updates
 */
async function handleTranscript(message) {
  const { transcript, call } = message;
  logger.debug(`Transcript update for call ${call?.id}:`, transcript?.slice(-100));
  
  // Real-time transcripts can be used for live monitoring dashboards
}

/**
 * Handle function calls from the AI assistant
 * Used for custom tool integrations
 */
function handleFunctionCall(message, res) {
  const { functionCall, call } = message;
  
  logger.info(`Function call: ${functionCall?.name}`, { callId: call?.id });
  
  // Handle different function calls
  switch (functionCall?.name) {
    case 'checkBusinessHours':
      const isOpen = isWithinBusinessHours();
      return res.json({
        result: { isOpen, message: isOpen ? 'We are currently open.' : 'We are currently closed.' }
      });
    
    default:
      return res.json({
        result: { error: `Unknown function: ${functionCall?.name}` }
      });
  }
}

/**
 * Handle assistant request (for dynamic assistant configuration)
 */
function handleAssistantRequest(body, res) {
  logger.info('Assistant request received');
  
  // Return the assistant configuration or override
  // This allows dynamic configuration based on caller or time
  return res.json({
    assistant: {
      // Can override assistant settings here
      // firstMessage: 'Custom greeting...'
    }
  });
}

/**
 * Format transcript array into readable string
 */
function formatTranscript(transcript) {
  if (!transcript || !Array.isArray(transcript)) {
    return '';
  }

  return transcript.map(entry => {
    const role = entry.role === 'assistant' ? 'AI' : 'Caller';
    return `${role}: ${entry.message}`;
  }).join('\n');
}

/**
 * Check if current time is within business hours
 */
function isWithinBusinessHours() {
  const businessHoursService = require('../services/business-hours');
  return businessHoursService.isWithinBusinessHours();
}

module.exports = router;
