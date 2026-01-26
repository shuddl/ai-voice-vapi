/**
 * HubSpot Service Module
 * Handles all interactions with HubSpot CRM for contact and call management
 */

const hubspot = require('@hubspot/api-client');
const logger = require('../utils/logger');

class HubSpotService {
  constructor() {
    this.client = new hubspot.Client({
      accessToken: process.env.HUBSPOT_ACCESS_TOKEN
    });
  }

  /**
   * Search for a contact by phone number
   * @param {string} phone - Phone number to search for
   * @returns {Promise<Object|null>} Contact object or null if not found
   */
  async findContactByPhone(phone) {
    try {
      // Normalize phone number for search
      const normalizedPhone = this.normalizePhone(phone);
      
      const searchRequest = {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'phone',
                operator: 'CONTAINS_TOKEN',
                value: normalizedPhone.slice(-10) // Last 10 digits
              }
            ]
          },
          {
            filters: [
              {
                propertyName: 'mobilephone',
                operator: 'CONTAINS_TOKEN',
                value: normalizedPhone.slice(-10)
              }
            ]
          }
        ],
        properties: [
          'firstname', 'lastname', 'email', 'phone', 'mobilephone',
          'pickup_zip', 'dropoff_zip', 'vehicle_year', 'vehicle_make',
          'vehicle_model', 'transport_type', 'pickup_timeframe'
        ],
        limit: 1
      };

      const response = await this.client.crm.contacts.searchApi.doSearch(searchRequest);
      
      if (response.results && response.results.length > 0) {
        logger.info(`Found existing contact: ${response.results[0].id}`);
        return response.results[0];
      }
      
      return null;
    } catch (error) {
      logger.error('Error searching for contact:', error.message);
      return null;
    }
  }

  /**
   * Create a new contact in HubSpot
   * @param {Object} contactData - Contact information
   * @returns {Promise<Object>} Created contact
   */
  async createContact(contactData) {
    try {
      const properties = this.buildContactProperties(contactData);
      
      const response = await this.client.crm.contacts.basicApi.create({
        properties,
        associations: []
      });

      logger.info(`Created new contact: ${response.id}`);
      return response;
    } catch (error) {
      logger.error('Error creating contact:', error.message);
      throw error;
    }
  }

  /**
   * Update an existing contact
   * @param {string} contactId - HubSpot contact ID
   * @param {Object} contactData - Updated contact information
   * @returns {Promise<Object>} Updated contact
   */
  async updateContact(contactId, contactData) {
    try {
      const properties = this.buildContactProperties(contactData, true);
      
      const response = await this.client.crm.contacts.basicApi.update(contactId, {
        properties
      });

      logger.info(`Updated contact: ${contactId}`);
      return response;
    } catch (error) {
      logger.error('Error updating contact:', error.message);
      throw error;
    }
  }

  /**
   * Create or update a contact based on phone number
   * @param {Object} contactData - Contact information
   * @returns {Promise<Object>} Contact object
   */
  async createOrUpdateContact(contactData) {
    try {
      // Search for existing contact
      const existingContact = await this.findContactByPhone(contactData.phone);

      if (existingContact) {
        // Update existing contact with new information
        return await this.updateContact(existingContact.id, contactData);
      } else {
        // Create new contact
        return await this.createContact(contactData);
      }
    } catch (error) {
      logger.error('Error in createOrUpdateContact:', error.message);
      throw error;
    }
  }

  /**
   * Log a call engagement in HubSpot
   * @param {string} contactId - HubSpot contact ID
   * @param {Object} callData - Call information
   * @param {Object} contactData - Contact/transport data for notes
   * @returns {Promise<Object>} Created call engagement
   */
  async logCall(contactId, callData, contactData) {
    try {
      // Build call notes with transport details
      const callNotes = this.buildCallNotes(callData, contactData);
      
      // Create call engagement
      const callProperties = {
        hs_timestamp: callData.startedAt || new Date().toISOString(),
        hs_call_title: 'AI Receptionist - Transport Inquiry',
        hs_call_body: callNotes,
        hs_call_duration: callData.duration || 0,
        hs_call_from_number: contactData.phone || '',
        hs_call_to_number: process.env.TWILIO_PHONE_NUMBER || '',
        hs_call_status: 'COMPLETED',
        hs_call_direction: 'INBOUND',
        hs_call_disposition: 'f240bbac-87c9-4f6e-bf70-924b57d47db7', // Connected
        hs_call_source: 'INTEGRATIONS_PLATFORM'
      };

      // Add recording URL if available
      if (callData.recordingUrl) {
        callProperties.hs_call_recording_url = callData.recordingUrl;
      }

      // Create the call
      const callResponse = await this.client.crm.objects.calls.basicApi.create({
        properties: callProperties,
        associations: [
          {
            to: { id: contactId },
            types: [
              {
                associationCategory: 'HUBSPOT_DEFINED',
                associationTypeId: 194 // Call to Contact
              }
            ]
          }
        ]
      });

      logger.info(`Created call engagement: ${callResponse.id}`);
      return callResponse;
    } catch (error) {
      logger.error('Error logging call:', error.message);
      throw error;
    }
  }

  /**
   * Build contact properties object for HubSpot API
   * @param {Object} contactData - Raw contact data
   * @param {boolean} isUpdate - Whether this is an update (skip empty values)
   * @returns {Object} HubSpot properties object
   */
  buildContactProperties(contactData, isUpdate = false) {
    const properties = {};

    // Map standard properties
    const mappings = {
      firstName: 'firstname',
      lastName: 'lastname',
      email: 'email',
      phone: 'phone',
      pickupZip: 'pickup_zip',
      dropoffZip: 'dropoff_zip',
      vehicleYear: 'vehicle_year',
      vehicleMake: 'vehicle_make',
      vehicleModel: 'vehicle_model',
      transportType: 'transport_type',
      pickupTimeframe: 'pickup_timeframe'
    };

    for (const [dataKey, hubspotKey] of Object.entries(mappings)) {
      const value = contactData[dataKey];
      
      // For updates, only include non-empty values
      // For creates, include all values
      if (!isUpdate || (value && value.trim())) {
        properties[hubspotKey] = value || '';
      }
    }

    // Add lead source for new contacts
    if (!isUpdate) {
      properties.hs_lead_status = 'NEW';
      properties.lifecyclestage = 'lead';
    }

    // Update last AI call date
    properties.last_ai_call_date = new Date().toISOString().split('T')[0];

    return properties;
  }

  /**
   * Build formatted call notes with transport details
   * @param {Object} callData - Call information
   * @param {Object} contactData - Contact/transport data
   * @returns {string} Formatted call notes
   */
  buildCallNotes(callData, contactData) {
    const sections = [];

    // Header
    sections.push('=== AI RECEPTIONIST CALL ===');
    sections.push(`Date: ${new Date(callData.startedAt || Date.now()).toLocaleString()}`);
    sections.push(`Duration: ${Math.round((callData.duration || 0) / 1000)} seconds`);
    sections.push('');

    // Transport Details
    sections.push('--- TRANSPORT REQUEST DETAILS ---');
    sections.push(`Caller Name: ${contactData.firstName} ${contactData.lastName}`.trim() || 'Not provided');
    sections.push(`Phone: ${contactData.phone || 'Not provided'}`);
    sections.push(`Email: ${contactData.email || 'Not provided'}`);
    sections.push('');
    sections.push(`Pickup ZIP: ${contactData.pickupZip || 'Not provided'}`);
    sections.push(`Dropoff ZIP: ${contactData.dropoffZip || 'Not provided'}`);
    sections.push('');
    sections.push(`Vehicle: ${contactData.vehicleYear || ''} ${contactData.vehicleMake || ''} ${contactData.vehicleModel || ''}`.trim() || 'Not provided');
    sections.push(`Transport Type: ${contactData.transportType || 'Not provided'}`);
    sections.push(`Pickup Timeframe: ${contactData.pickupTimeframe || 'Not provided'}`);
    
    if (contactData.additionalNotes) {
      sections.push('');
      sections.push(`Additional Notes: ${contactData.additionalNotes}`);
    }

    // Call Summary
    if (callData.summary) {
      sections.push('');
      sections.push('--- AI SUMMARY ---');
      sections.push(callData.summary);
    }

    // Success Evaluation
    if (callData.successEvaluation) {
      sections.push('');
      sections.push(`Call Evaluation: ${callData.successEvaluation}`);
    }

    // Transcript
    if (callData.transcript) {
      sections.push('');
      sections.push('--- CALL TRANSCRIPT ---');
      sections.push(callData.transcript);
    }

    return sections.join('\n');
  }

  /**
   * Normalize phone number for consistent formatting
   * @param {string} phone - Raw phone number
   * @returns {string} Normalized phone number
   */
  normalizePhone(phone) {
    if (!phone) return '';
    // Remove all non-digit characters
    return phone.replace(/\D/g, '');
  }

  /**
   * Get contact by ID
   * @param {string} contactId - HubSpot contact ID
   * @returns {Promise<Object>} Contact object
   */
  async getContact(contactId) {
    try {
      const response = await this.client.crm.contacts.basicApi.getById(contactId, [
        'firstname', 'lastname', 'email', 'phone',
        'pickup_zip', 'dropoff_zip', 'vehicle_year', 'vehicle_make',
        'vehicle_model', 'transport_type', 'pickup_timeframe'
      ]);
      return response;
    } catch (error) {
      logger.error('Error getting contact:', error.message);
      throw error;
    }
  }

  /**
   * Create custom properties for transport data
   * @returns {Promise<void>}
   */
  async createCustomProperties() {
    const customProperties = [
      {
        name: 'pickup_zip',
        label: 'Pickup ZIP Code',
        type: 'string',
        fieldType: 'text',
        groupName: 'contactinformation',
        description: 'ZIP code for vehicle pickup location'
      },
      {
        name: 'dropoff_zip',
        label: 'Dropoff ZIP Code',
        type: 'string',
        fieldType: 'text',
        groupName: 'contactinformation',
        description: 'ZIP code for vehicle dropoff location'
      },
      {
        name: 'vehicle_year',
        label: 'Vehicle Year',
        type: 'string',
        fieldType: 'text',
        groupName: 'contactinformation',
        description: 'Year of the vehicle to be transported'
      },
      {
        name: 'vehicle_make',
        label: 'Vehicle Make',
        type: 'string',
        fieldType: 'text',
        groupName: 'contactinformation',
        description: 'Make/manufacturer of the vehicle'
      },
      {
        name: 'vehicle_model',
        label: 'Vehicle Model',
        type: 'string',
        fieldType: 'text',
        groupName: 'contactinformation',
        description: 'Model of the vehicle'
      },
      {
        name: 'transport_type',
        label: 'Transport Type',
        type: 'enumeration',
        fieldType: 'select',
        groupName: 'contactinformation',
        description: 'Preferred transport carrier type',
        options: [
          { label: 'Open', value: 'open' },
          { label: 'Enclosed', value: 'enclosed' }
        ]
      },
      {
        name: 'pickup_timeframe',
        label: 'Pickup Timeframe',
        type: 'string',
        fieldType: 'text',
        groupName: 'contactinformation',
        description: 'Desired pickup date or timeframe'
      },
      {
        name: 'last_ai_call_date',
        label: 'Last AI Call Date',
        type: 'date',
        fieldType: 'date',
        groupName: 'contactinformation',
        description: 'Date of the most recent AI receptionist call'
      }
    ];

    for (const property of customProperties) {
      try {
        await this.client.crm.properties.coreApi.create('contacts', property);
        logger.info(`Created property: ${property.name}`);
      } catch (error) {
        if (error.code === 409 || error.message?.includes('already exists')) {
          logger.info(`Property already exists: ${property.name}`);
        } else {
          logger.error(`Error creating property ${property.name}:`, error.message);
        }
      }
    }
  }
}

module.exports = new HubSpotService();
