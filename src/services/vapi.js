/**
 * Vapi Service Module
 * Handles all interactions with the Vapi API for AI voice agent management
 */

const axios = require('axios');
const logger = require('../utils/logger');

const VAPI_BASE_URL = 'https://api.vapi.ai';

class VapiService {
  constructor() {
    this.apiKey = process.env.VAPI_API_KEY;
    this.assistantId = process.env.VAPI_ASSISTANT_ID;
    
    this.client = axios.create({
      baseURL: VAPI_BASE_URL,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
  }

  /**
   * Create a new assistant with the provided configuration
   * @param {Object} config - Assistant configuration object
   * @returns {Promise<Object>} Created assistant details
   */
  async createAssistant(config) {
    try {
      logger.info('Creating new Vapi assistant...');
      
      const response = await this.client.post('/assistant', config);
      
      logger.info(`Assistant created successfully with ID: ${response.data.id}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to create Vapi assistant:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Update an existing assistant
   * @param {string} assistantId - The assistant ID to update
   * @param {Object} config - Updated configuration
   * @returns {Promise<Object>} Updated assistant details
   */
  async updateAssistant(assistantId, config) {
    try {
      logger.info(`Updating assistant ${assistantId}...`);
      
      const response = await this.client.patch(`/assistant/${assistantId}`, config);
      
      logger.info('Assistant updated successfully');
      return response.data;
    } catch (error) {
      logger.error('Failed to update Vapi assistant:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get assistant details
   * @param {string} assistantId - The assistant ID
   * @returns {Promise<Object>} Assistant details
   */
  async getAssistant(assistantId) {
    try {
      const response = await this.client.get(`/assistant/${assistantId}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to get Vapi assistant:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * List all assistants
   * @returns {Promise<Array>} List of assistants
   */
  async listAssistants() {
    try {
      const response = await this.client.get('/assistant');
      return response.data;
    } catch (error) {
      logger.error('Failed to list Vapi assistants:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Delete an assistant
   * @param {string} assistantId - The assistant ID to delete
   * @returns {Promise<void>}
   */
  async deleteAssistant(assistantId) {
    try {
      logger.info(`Deleting assistant ${assistantId}...`);
      await this.client.delete(`/assistant/${assistantId}`);
      logger.info('Assistant deleted successfully');
    } catch (error) {
      logger.error('Failed to delete Vapi assistant:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get call details
   * @param {string} callId - The call ID
   * @returns {Promise<Object>} Call details
   */
  async getCall(callId) {
    try {
      const response = await this.client.get(`/call/${callId}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to get call details:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * List calls with optional filters
   * @param {Object} filters - Optional filters (assistantId, limit, etc.)
   * @returns {Promise<Array>} List of calls
   */
  async listCalls(filters = {}) {
    try {
      const response = await this.client.get('/call', { params: filters });
      return response.data;
    } catch (error) {
      logger.error('Failed to list calls:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Create an outbound call (for testing purposes)
   * @param {Object} callConfig - Call configuration
   * @returns {Promise<Object>} Call details
   */
  async createCall(callConfig) {
    try {
      logger.info('Creating outbound call...');
      
      const response = await this.client.post('/call/phone', {
        assistantId: this.assistantId,
        ...callConfig
      });
      
      logger.info(`Call created with ID: ${response.data.id}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to create call:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get phone number details
   * @param {string} phoneNumberId - The phone number ID
   * @returns {Promise<Object>} Phone number details
   */
  async getPhoneNumber(phoneNumberId) {
    try {
      const response = await this.client.get(`/phone-number/${phoneNumberId}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to get phone number:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Import a Twilio phone number to Vapi
   * @param {Object} phoneConfig - Phone number configuration
   * @returns {Promise<Object>} Imported phone number details
   */
  async importPhoneNumber(phoneConfig) {
    try {
      logger.info('Importing phone number to Vapi...');
      
      const response = await this.client.post('/phone-number', {
        provider: 'twilio',
        ...phoneConfig
      });
      
      logger.info(`Phone number imported with ID: ${response.data.id}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to import phone number:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Update phone number configuration
   * @param {string} phoneNumberId - The phone number ID
   * @param {Object} config - Updated configuration
   * @returns {Promise<Object>} Updated phone number details
   */
  async updatePhoneNumber(phoneNumberId, config) {
    try {
      const response = await this.client.patch(`/phone-number/${phoneNumberId}`, config);
      return response.data;
    } catch (error) {
      logger.error('Failed to update phone number:', error.response?.data || error.message);
      throw error;
    }
  }
}

module.exports = new VapiService();
