#!/usr/bin/env node

/**
 * Vapi Assistant Setup Script
 * Creates or updates the AI voice assistant in Vapi
 */

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const axios = require('axios');

const VAPI_BASE_URL = 'https://api.vapi.ai';

async function main() {
  console.log('🤖 Vapi Assistant Setup\n');

  // Validate environment
  if (!process.env.VAPI_API_KEY) {
    console.error('❌ Error: VAPI_API_KEY is not set in environment variables');
    console.log('Please set VAPI_API_KEY in your .env file');
    process.exit(1);
  }

  // Load assistant configuration
  const configPath = path.join(__dirname, '../config/vapi-assistant.json');
  
  if (!fs.existsSync(configPath)) {
    console.error('❌ Error: Assistant configuration file not found');
    console.log(`Expected at: ${configPath}`);
    process.exit(1);
  }

  let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  
  // Replace template variables
  config = replaceTemplateVariables(config);

  const client = axios.create({
    baseURL: VAPI_BASE_URL,
    headers: {
      'Authorization': `Bearer ${process.env.VAPI_API_KEY}`,
      'Content-Type': 'application/json'
    }
  });

  try {
    // Check if assistant already exists
    if (process.env.VAPI_ASSISTANT_ID) {
      console.log(`📝 Updating existing assistant: ${process.env.VAPI_ASSISTANT_ID}`);
      
      const response = await client.patch(`/assistant/${process.env.VAPI_ASSISTANT_ID}`, config);
      
      console.log('✅ Assistant updated successfully!');
      console.log(`   ID: ${response.data.id}`);
      console.log(`   Name: ${response.data.name}`);
      
    } else {
      console.log('📝 Creating new assistant...');
      
      const response = await client.post('/assistant', config);
      
      console.log('✅ Assistant created successfully!');
      console.log(`   ID: ${response.data.id}`);
      console.log(`   Name: ${response.data.name}`);
      console.log('\n⚠️  Important: Add this to your .env file:');
      console.log(`   VAPI_ASSISTANT_ID=${response.data.id}`);
    }

    console.log('\n📋 Next Steps:');
    console.log('   1. Ensure VAPI_ASSISTANT_ID is set in .env');
    console.log('   2. Run: npm run setup:twilio');
    console.log('   3. Configure your Twilio phone number');
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
    process.exit(1);
  }
}

/**
 * Replace template variables in configuration
 */
function replaceTemplateVariables(config) {
  const configString = JSON.stringify(config);
  
  const variables = {
    '{{companyName}}': process.env.COMPANY_NAME || 'Auto Transport Company',
    '{{webhookBaseUrl}}': process.env.WEBHOOK_BASE_URL || 'http://localhost:3000'
  };

  let result = configString;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value);
  }

  return JSON.parse(result);
}

main();
