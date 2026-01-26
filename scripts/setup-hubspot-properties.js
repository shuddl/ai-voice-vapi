#!/usr/bin/env node

/**
 * HubSpot Properties Setup Script
 * Creates custom contact properties for vehicle transport data
 */

require('dotenv').config();

const hubspot = require('@hubspot/api-client');

async function main() {
  console.log('📊 HubSpot Properties Setup\n');

  // Validate environment
  if (!process.env.HUBSPOT_ACCESS_TOKEN) {
    console.error('❌ Error: HUBSPOT_ACCESS_TOKEN is not set in environment variables');
    console.log('Please set HUBSPOT_ACCESS_TOKEN in your .env file');
    console.log('\nTo get an access token:');
    console.log('1. Go to HubSpot Settings > Integrations > Private Apps');
    console.log('2. Create a new private app');
    console.log('3. Grant scopes: crm.objects.contacts.read, crm.objects.contacts.write');
    console.log('4. Grant scopes: crm.objects.calls.read, crm.objects.calls.write');
    console.log('5. Copy the access token');
    process.exit(1);
  }

  const client = new hubspot.Client({
    accessToken: process.env.HUBSPOT_ACCESS_TOKEN
  });

  // Define custom properties for transport data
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
        { label: 'Open', value: 'open', displayOrder: 1 },
        { label: 'Enclosed', value: 'enclosed', displayOrder: 2 }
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

  console.log('Creating custom contact properties...\n');

  let created = 0;
  let skipped = 0;
  let errors = 0;

  for (const property of customProperties) {
    try {
      await client.crm.properties.coreApi.create('contacts', property);
      console.log(`✅ Created: ${property.label}`);
      created++;
    } catch (error) {
      if (error.code === 409 || error.body?.message?.includes('already exists')) {
        console.log(`⏭️  Skipped (exists): ${property.label}`);
        skipped++;
      } else {
        console.error(`❌ Error creating ${property.label}:`, error.body?.message || error.message);
        errors++;
      }
    }
  }

  console.log('\n📋 Summary:');
  console.log(`   Created: ${created}`);
  console.log(`   Skipped: ${skipped}`);
  console.log(`   Errors: ${errors}`);

  if (errors === 0) {
    console.log('\n✅ HubSpot setup complete!');
    console.log('\n📋 Next Steps:');
    console.log('   1. Run: npm run setup:vapi');
    console.log('   2. Run: npm run setup:twilio');
  } else {
    console.log('\n⚠️  Some properties could not be created. Please check the errors above.');
  }

  // Test API connection
  console.log('\n🔍 Testing HubSpot API connection...');
  try {
    const response = await client.crm.contacts.basicApi.getPage(1);
    console.log('✅ HubSpot API connection successful!');
    console.log(`   Found ${response.results?.length || 0} contacts`);
  } catch (error) {
    console.error('❌ HubSpot API connection failed:', error.body?.message || error.message);
  }
}

main();
