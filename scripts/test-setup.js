#!/usr/bin/env node

/**
 * Setup Verification Script
 * Tests all integrations to ensure proper configuration
 */

require('dotenv').config();

const axios = require('axios');
const twilio = require('twilio');
const hubspot = require('@hubspot/api-client');

const VAPI_BASE_URL = 'https://api.vapi.ai';

async function main() {
  console.log('🔍 AI Voice Receptionist - Setup Verification\n');
  console.log('='.repeat(60));

  let allPassed = true;

  // Test 1: Environment Variables
  console.log('\n📋 1. Environment Variables');
  console.log('-'.repeat(40));
  
  const envVars = {
    'VAPI_API_KEY': process.env.VAPI_API_KEY,
    'VAPI_ASSISTANT_ID': process.env.VAPI_ASSISTANT_ID,
    'TWILIO_ACCOUNT_SID': process.env.TWILIO_ACCOUNT_SID,
    'TWILIO_AUTH_TOKEN': process.env.TWILIO_AUTH_TOKEN,
    'TWILIO_PHONE_NUMBER': process.env.TWILIO_PHONE_NUMBER,
    'HUBSPOT_ACCESS_TOKEN': process.env.HUBSPOT_ACCESS_TOKEN,
    'WEBHOOK_BASE_URL': process.env.WEBHOOK_BASE_URL,
    'FORWARD_PHONE_NUMBER': process.env.FORWARD_PHONE_NUMBER
  };

  for (const [key, value] of Object.entries(envVars)) {
    if (value) {
      console.log(`   ✅ ${key}: configured`);
    } else {
      console.log(`   ❌ ${key}: missing`);
      allPassed = false;
    }
  }

  // Test 2: Vapi API
  console.log('\n📋 2. Vapi API Connection');
  console.log('-'.repeat(40));
  
  if (process.env.VAPI_API_KEY) {
    try {
      const vapiClient = axios.create({
        baseURL: VAPI_BASE_URL,
        headers: {
          'Authorization': `Bearer ${process.env.VAPI_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      const response = await vapiClient.get('/assistant');
      console.log(`   ✅ API connection successful`);
      console.log(`   ✅ Found ${response.data.length} assistant(s)`);

      if (process.env.VAPI_ASSISTANT_ID) {
        try {
          const assistant = await vapiClient.get(`/assistant/${process.env.VAPI_ASSISTANT_ID}`);
          console.log(`   ✅ Assistant found: ${assistant.data.name}`);
        } catch (e) {
          console.log(`   ❌ Assistant not found: ${process.env.VAPI_ASSISTANT_ID}`);
          allPassed = false;
        }
      }
    } catch (error) {
      console.log(`   ❌ API connection failed: ${error.response?.data?.message || error.message}`);
      allPassed = false;
    }
  } else {
    console.log('   ⏭️  Skipped (no API key)');
  }

  // Test 3: Twilio API
  console.log('\n📋 3. Twilio API Connection');
  console.log('-'.repeat(40));
  
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    try {
      const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      
      const account = await twilioClient.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
      console.log(`   ✅ API connection successful`);
      console.log(`   ✅ Account: ${account.friendlyName}`);

      if (process.env.TWILIO_PHONE_NUMBER) {
        const numbers = await twilioClient.incomingPhoneNumbers.list({
          phoneNumber: process.env.TWILIO_PHONE_NUMBER
        });
        
        if (numbers.length > 0) {
          console.log(`   ✅ Phone number found: ${numbers[0].friendlyName}`);
          console.log(`   ✅ Voice URL: ${numbers[0].voiceUrl || 'not configured'}`);
        } else {
          console.log(`   ❌ Phone number not found: ${process.env.TWILIO_PHONE_NUMBER}`);
          allPassed = false;
        }
      }
    } catch (error) {
      console.log(`   ❌ API connection failed: ${error.message}`);
      allPassed = false;
    }
  } else {
    console.log('   ⏭️  Skipped (no credentials)');
  }

  // Test 4: HubSpot API
  console.log('\n📋 4. HubSpot API Connection');
  console.log('-'.repeat(40));
  
  if (process.env.HUBSPOT_ACCESS_TOKEN) {
    try {
      const hubspotClient = new hubspot.Client({
        accessToken: process.env.HUBSPOT_ACCESS_TOKEN
      });

      const response = await hubspotClient.crm.contacts.basicApi.getPage(1);
      console.log(`   ✅ API connection successful`);
      console.log(`   ✅ Contacts accessible`);

      // Check for custom properties
      const properties = await hubspotClient.crm.properties.coreApi.getAll('contacts');
      const customProps = ['pickup_zip', 'dropoff_zip', 'vehicle_year', 'vehicle_make', 'vehicle_model', 'transport_type'];
      
      const foundProps = customProps.filter(prop => 
        properties.results.some(p => p.name === prop)
      );
      
      console.log(`   ✅ Custom properties: ${foundProps.length}/${customProps.length} found`);
      
      if (foundProps.length < customProps.length) {
        const missing = customProps.filter(p => !foundProps.includes(p));
        console.log(`   ⚠️  Missing properties: ${missing.join(', ')}`);
        console.log(`   ℹ️  Run: npm run setup:hubspot`);
      }
    } catch (error) {
      console.log(`   ❌ API connection failed: ${error.body?.message || error.message}`);
      allPassed = false;
    }
  } else {
    console.log('   ⏭️  Skipped (no access token)');
  }

  // Test 5: Webhook URL
  console.log('\n📋 5. Webhook URL Accessibility');
  console.log('-'.repeat(40));
  
  if (process.env.WEBHOOK_BASE_URL) {
    try {
      const response = await axios.get(`${process.env.WEBHOOK_BASE_URL}/health`, {
        timeout: 10000
      });
      console.log(`   ✅ Webhook server is accessible`);
      console.log(`   ✅ Status: ${response.data.status}`);
    } catch (error) {
      if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        console.log(`   ⚠️  Server not accessible (may not be running)`);
        console.log(`   ℹ️  Start server with: npm start`);
      } else {
        console.log(`   ⚠️  Could not reach webhook URL: ${error.message}`);
      }
    }
  } else {
    console.log('   ⏭️  Skipped (no webhook URL)');
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 VERIFICATION SUMMARY');
  console.log('='.repeat(60));
  
  if (allPassed) {
    console.log('\n✅ All checks passed! Your setup is ready.');
    console.log('\n📋 To start the server:');
    console.log('   npm start');
    console.log('\n📋 To test:');
    console.log('   1. Ensure the server is running and publicly accessible');
    console.log('   2. Call your Twilio phone number');
    console.log('   3. Check HubSpot for the new contact and call log');
  } else {
    console.log('\n⚠️  Some checks failed. Please review the issues above.');
    console.log('\n📋 Setup commands:');
    console.log('   npm run setup:hubspot  - Create HubSpot properties');
    console.log('   npm run setup:vapi     - Create/update Vapi assistant');
    console.log('   npm run setup:twilio   - Configure Twilio webhooks');
  }
}

main().catch(console.error);
