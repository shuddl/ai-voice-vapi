/**
 * Twilio Service Module
 * Handles all interactions with Twilio for telephony operations
 */

const twilio = require('twilio');
const logger = require('../utils/logger');

class TwilioService {
  constructor() {
    this.accountSid = process.env.TWILIO_ACCOUNT_SID;
    this.authToken = process.env.TWILIO_AUTH_TOKEN;
    this.phoneNumber = process.env.TWILIO_PHONE_NUMBER;
    this.forwardNumber = process.env.FORWARD_PHONE_NUMBER;
    
    if (this.accountSid && this.authToken && this.accountSid.startsWith('AC')) {
      this.client = twilio(this.accountSid, this.authToken);
    } else {
      this.client = null;
    }
  }

  /**
   * Generate TwiML for forwarding calls to a human agent
   * @param {string} forwardTo - Phone number to forward to
   * @returns {string} TwiML response
   */
  generateForwardTwiML(forwardTo) {
    const VoiceResponse = twilio.twiml.VoiceResponse;
    const response = new VoiceResponse();
    
    response.say({
      voice: 'Polly.Joanna'
    }, 'Please hold while we connect you to a team member.');
    
    response.dial({
      callerId: this.phoneNumber,
      timeout: 30,
      action: `${process.env.WEBHOOK_BASE_URL}/webhook/twilio/dial-status`
    }, forwardTo);
    
    return response.toString();
  }

  /**
   * Generate TwiML for routing to AI agent via Vapi
   * @returns {string} TwiML response
   */
  generateAIRouteTwiML() {
    const VoiceResponse = twilio.twiml.VoiceResponse;
    const response = new VoiceResponse();
    
    // Connect to Vapi via SIP
    // Vapi will handle the conversation
    const dial = response.dial();
    dial.sip(`sip:${process.env.VAPI_ASSISTANT_ID}@sip.vapi.ai`);
    
    return response.toString();
  }

  /**
   * Generate TwiML for voicemail fallback
   * @returns {string} TwiML response
   */
  generateVoicemailTwiML() {
    const VoiceResponse = twilio.twiml.VoiceResponse;
    const response = new VoiceResponse();
    
    response.say({
      voice: 'Polly.Joanna'
    }, 'We apologize, but all of our team members are currently unavailable. Please leave a message after the beep, and we will return your call as soon as possible.');
    
    response.record({
      maxLength: 120,
      action: `${process.env.WEBHOOK_BASE_URL}/webhook/twilio/recording`,
      transcribe: true,
      transcribeCallback: `${process.env.WEBHOOK_BASE_URL}/webhook/twilio/transcription`
    });
    
    return response.toString();
  }

  /**
   * Get phone number details
   * @param {string} phoneNumber - Phone number to look up
   * @returns {Promise<Object>} Phone number details
   */
  async getPhoneNumberInfo(phoneNumber) {
    try {
      const numbers = await this.client.incomingPhoneNumbers.list({
        phoneNumber: phoneNumber
      });
      
      if (numbers.length > 0) {
        return numbers[0];
      }
      
      return null;
    } catch (error) {
      logger.error('Error getting phone number info:', error.message);
      throw error;
    }
  }

  /**
   * Update phone number webhook configuration
   * @param {string} phoneNumberSid - Twilio phone number SID
   * @param {Object} config - Webhook configuration
   * @returns {Promise<Object>} Updated phone number
   */
  async updatePhoneNumberWebhooks(phoneNumberSid, config) {
    try {
      const updated = await this.client.incomingPhoneNumbers(phoneNumberSid).update({
        voiceUrl: config.voiceUrl,
        voiceMethod: config.voiceMethod || 'POST',
        statusCallback: config.statusCallback,
        statusCallbackMethod: config.statusCallbackMethod || 'POST'
      });
      
      logger.info(`Updated phone number webhooks: ${phoneNumberSid}`);
      return updated;
    } catch (error) {
      logger.error('Error updating phone number webhooks:', error.message);
      throw error;
    }
  }

  /**
   * List available phone numbers for purchase
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Available phone numbers
   */
  async listAvailableNumbers(options = {}) {
    try {
      const numbers = await this.client.availablePhoneNumbers('US')
        .local
        .list({
          areaCode: options.areaCode,
          contains: options.contains,
          limit: options.limit || 10
        });
      
      return numbers;
    } catch (error) {
      logger.error('Error listing available numbers:', error.message);
      throw error;
    }
  }

  /**
   * Purchase a phone number
   * @param {string} phoneNumber - Phone number to purchase
   * @returns {Promise<Object>} Purchased phone number details
   */
  async purchasePhoneNumber(phoneNumber) {
    try {
      const purchased = await this.client.incomingPhoneNumbers.create({
        phoneNumber: phoneNumber,
        voiceUrl: `${process.env.WEBHOOK_BASE_URL}/webhook/twilio/voice`,
        voiceMethod: 'POST'
      });
      
      logger.info(`Purchased phone number: ${purchased.phoneNumber}`);
      return purchased;
    } catch (error) {
      logger.error('Error purchasing phone number:', error.message);
      throw error;
    }
  }

  /**
   * Get call details
   * @param {string} callSid - Twilio call SID
   * @returns {Promise<Object>} Call details
   */
  async getCall(callSid) {
    try {
      const call = await this.client.calls(callSid).fetch();
      return call;
    } catch (error) {
      logger.error('Error getting call:', error.message);
      throw error;
    }
  }

  /**
   * List recent calls
   * @param {Object} options - Filter options
   * @returns {Promise<Array>} List of calls
   */
  async listCalls(options = {}) {
    try {
      const calls = await this.client.calls.list({
        to: options.to || this.phoneNumber,
        limit: options.limit || 20
      });
      
      return calls;
    } catch (error) {
      logger.error('Error listing calls:', error.message);
      throw error;
    }
  }

  /**
   * Validate Twilio webhook signature
   * @param {string} signature - X-Twilio-Signature header
   * @param {string} url - Full webhook URL
   * @param {Object} params - Request body parameters
   * @returns {boolean} True if signature is valid
   */
  validateWebhookSignature(signature, url, params) {
    return twilio.validateRequest(
      this.authToken,
      signature,
      url,
      params
    );
  }
}

module.exports = new TwilioService();
