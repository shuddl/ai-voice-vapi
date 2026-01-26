#!/usr/bin/env node

/**
 * Twilio Setup Script
 * Configures Twilio phone number webhooks for the AI receptionist
 */

require('dotenv').config();

const twilio = require('twilio');

async function main() {
  console.log('📞 Twilio Setup\n');

  // Validate environment
  const required = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER', 'WEBHOOK_BASE_URL'];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    console.error('❌ Error: Missing required environment variables:');
    missing.forEach(key => console.log(`   - ${key}`));
    console.log('\nPlease set these in your .env file');
    process.exit(1);
  }

  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  const phoneNumber = process.env.TWILIO_PHONE_NUMBER;
  const webhookBaseUrl = process.env.WEBHOOK_BASE_URL;

  console.log(`📱 Phone Number: ${phoneNumber}`);
  console.log(`🌐 Webhook URL: ${webhookBaseUrl}`);
  console.log('');

  try {
    // Find the phone number
    console.log('🔍 Looking up phone number...');
    
    const numbers = await client.incomingPhoneNumbers.list({
      phoneNumber: phoneNumber
    });

    if (numbers.length === 0) {
      console.error('❌ Phone number not found in your Twilio account');
      console.log(`   Looking for: ${phoneNumber}`);
      console.log('\nPlease verify:');
      console.log('1. The phone number is correct');
      console.log('2. The phone number belongs to this Twilio account');
      process.exit(1);
    }

    const number = numbers[0];
    console.log(`✅ Found phone number: ${number.friendlyName}`);
    console.log(`   SID: ${number.sid}`);

    // Update webhook configuration
    console.log('\n📝 Updating webhook configuration...');

    const updated = await client.incomingPhoneNumbers(number.sid).update({
      voiceUrl: `${webhookBaseUrl}/webhook/twilio/voice`,
      voiceMethod: 'POST',
      statusCallback: `${webhookBaseUrl}/webhook/twilio/status`,
      statusCallbackMethod: 'POST'
    });

    console.log('✅ Webhooks configured successfully!');
    console.log(`   Voice URL: ${updated.voiceUrl}`);
    console.log(`   Status Callback: ${updated.statusCallback}`);

    // Display configuration summary
    console.log('\n📋 Configuration Summary:');
    console.log('─'.repeat(50));
    console.log(`Phone Number:     ${updated.phoneNumber}`);
    console.log(`Friendly Name:    ${updated.friendlyName}`);
    console.log(`Voice URL:        ${updated.voiceUrl}`);
    console.log(`Voice Method:     ${updated.voiceMethod}`);
    console.log(`Status Callback:  ${updated.statusCallback}`);
    console.log('─'.repeat(50));

    console.log('\n✅ Twilio setup complete!');
    console.log('\n📋 Next Steps:');
    console.log('   1. Deploy your webhook server');
    console.log('   2. Ensure the webhook URL is publicly accessible');
    console.log('   3. Test by calling the phone number');

    // Verify Vapi configuration
    if (!process.env.VAPI_ASSISTANT_ID) {
      console.log('\n⚠️  Warning: VAPI_ASSISTANT_ID is not set');
      console.log('   Run: npm run setup:vapi');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    
    if (error.code === 20003) {
      console.log('\nAuthentication failed. Please verify:');
      console.log('1. TWILIO_ACCOUNT_SID is correct');
      console.log('2. TWILIO_AUTH_TOKEN is correct');
    }
    
    process.exit(1);
  }
}

main();
