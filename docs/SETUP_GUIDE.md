# AI Voice Receptionist - Complete Setup Guide

This guide walks you through setting up the AI Voice Receptionist system from scratch.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Vapi Setup](#vapi-setup)
3. [Twilio Setup](#twilio-setup)
4. [HubSpot Setup](#hubspot-setup)
5. [Server Deployment](#server-deployment)
6. [Testing](#testing)
7. [Go Live Checklist](#go-live-checklist)

---

## Prerequisites

Before starting, ensure you have:

- [ ] Node.js 18+ installed
- [ ] A Vapi account (free tier available)
- [ ] A Twilio account with funds for phone number
- [ ] A HubSpot account (free CRM works)
- [ ] A server or hosting platform for the webhook server

---

## Vapi Setup

### Step 1: Create Vapi Account

1. Go to [dashboard.vapi.ai](https://dashboard.vapi.ai)
2. Sign up for a new account
3. Complete email verification

### Step 2: Get API Key

1. In the Vapi dashboard, click on your profile
2. Go to **Settings** → **API Keys**
3. Click **Create API Key**
4. Copy the key and save it securely

```
VAPI_API_KEY=vapi_xxxxxxxxxxxxxxxxxxxxxxxx
```

### Step 3: Configure Vapi (Automated)

The setup script will create your assistant automatically:

```bash
npm run setup:vapi
```

After running, copy the Assistant ID to your `.env`:

```
VAPI_ASSISTANT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

### Step 4: Verify in Dashboard

1. Go to Vapi Dashboard → Assistants
2. Find "Auto Transport AI Receptionist"
3. Review the configuration

---

## Twilio Setup

### Step 1: Create Twilio Account

1. Go to [twilio.com](https://www.twilio.com)
2. Sign up for a new account
3. Complete phone verification

### Step 2: Get Account Credentials

1. Go to Twilio Console
2. Find your **Account SID** and **Auth Token** on the dashboard
3. Copy both values

```
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Step 3: Purchase Phone Number

1. Go to **Phone Numbers** → **Buy a Number**
2. Search for a number (local or toll-free)
3. Purchase the number (~$1-2/month)
4. Note the phone number in E.164 format

```
TWILIO_PHONE_NUMBER=+14155551234
```

### Step 4: Configure Webhooks (Automated)

After deploying your server, run:

```bash
npm run setup:twilio
```

This configures the phone number to send calls to your webhook server.

### Step 5: Manual Configuration (Alternative)

If you prefer manual setup:

1. Go to **Phone Numbers** → **Manage** → **Active Numbers**
2. Click on your number
3. Under **Voice & Fax**:
   - **A Call Comes In**: Webhook, `https://your-domain.com/webhook/twilio/voice`, POST
   - **Call Status Changes**: `https://your-domain.com/webhook/twilio/status`, POST
4. Save

---

## HubSpot Setup

### Step 1: Create HubSpot Account

1. Go to [hubspot.com](https://www.hubspot.com)
2. Sign up for free CRM
3. Complete onboarding

### Step 2: Create Private App

1. Go to **Settings** (gear icon)
2. Navigate to **Integrations** → **Private Apps**
3. Click **Create a private app**
4. Name it "AI Voice Receptionist"
5. Go to **Scopes** tab and enable:
   - `crm.objects.contacts.read`
   - `crm.objects.contacts.write`
   - `crm.objects.calls.read`
   - `crm.objects.calls.write`
   - `crm.schemas.contacts.read`
   - `crm.schemas.contacts.write`
6. Click **Create app**
7. Copy the access token

```
HUBSPOT_ACCESS_TOKEN=pat-na1-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

### Step 3: Create Custom Properties (Automated)

Run the setup script:

```bash
npm run setup:hubspot
```

This creates all required custom contact properties.

### Step 4: Verify Properties

1. Go to **Settings** → **Properties**
2. Select **Contact properties**
3. Search for "pickup" or "vehicle"
4. Verify the custom properties exist

---

## Server Deployment

### Option A: Railway (Recommended for Quick Start)

1. Install Railway CLI:
   ```bash
   npm install -g @railway/cli
   ```

2. Login and initialize:
   ```bash
   railway login
   railway init
   ```

3. Add environment variables:
   ```bash
   railway variables set VAPI_API_KEY=xxx
   railway variables set VAPI_ASSISTANT_ID=xxx
   # ... add all variables
   ```

4. Deploy:
   ```bash
   railway up
   ```

5. Get your public URL:
   ```bash
   railway domain
   ```

### Option B: Render

1. Create account at [render.com](https://render.com)
2. Connect your GitHub repository
3. Create new **Web Service**
4. Configure:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Add environment variables in dashboard
6. Deploy

### Option C: DigitalOcean App Platform

1. Create account at [digitalocean.com](https://www.digitalocean.com)
2. Go to **Apps** → **Create App**
3. Connect GitHub repository
4. Configure environment variables
5. Deploy

### Option D: VPS (Manual)

```bash
# On your server
git clone <repository>
cd ai-voice-receptionist
npm install

# Install PM2
npm install -g pm2

# Create .env file with all variables
nano .env

# Start with PM2
pm2 start src/server.js --name ai-receptionist
pm2 save
pm2 startup
```

### Post-Deployment

After deployment, update your `.env`:

```
WEBHOOK_BASE_URL=https://your-actual-domain.com
```

Then run the Twilio setup to configure webhooks:

```bash
npm run setup:twilio
```

---

## Testing

### Step 1: Verify Server

```bash
# Check health endpoint
curl https://your-domain.com/health

# Expected response:
# {"status":"healthy","timestamp":"...","uptime":...}
```

### Step 2: Run Verification Script

```bash
node scripts/test-setup.js
```

This checks all integrations and reports any issues.

### Step 3: Test Call (After Hours)

1. Ensure current time is outside business hours (or temporarily change config)
2. Call your Twilio phone number
3. AI should answer and collect information
4. Provide test data:
   - Name: "Test User"
   - Pickup ZIP: "90210"
   - Dropoff ZIP: "10001"
   - Vehicle: "2022 Toyota Camry"
   - Transport: "Open"
   - Timeframe: "Next week"
5. Complete the call

### Step 4: Verify HubSpot

1. Go to HubSpot → Contacts
2. Search for "Test User" or the phone number you called from
3. Verify:
   - Contact was created
   - Custom properties are populated
   - Call engagement is logged
   - Transcript is included

### Step 5: Test Call (Business Hours)

1. Ensure current time is within business hours
2. Call your Twilio phone number
3. Call should forward to `FORWARD_PHONE_NUMBER`
4. If no answer, should fall back to AI

---

## Go Live Checklist

Before going live, verify:

### Configuration
- [ ] All environment variables are set correctly
- [ ] `WEBHOOK_BASE_URL` points to production server
- [ ] `COMPANY_NAME` is set to your actual company name
- [ ] Business hours are configured correctly
- [ ] `FORWARD_PHONE_NUMBER` is your actual business line

### Vapi
- [ ] Assistant is created and configured
- [ ] First message mentions correct company name
- [ ] System prompt includes correct company name
- [ ] Test call completes successfully

### Twilio
- [ ] Phone number is purchased and active
- [ ] Webhooks are configured correctly
- [ ] Test call routes correctly

### HubSpot
- [ ] Custom properties are created
- [ ] Access token has correct scopes
- [ ] Test contact was created successfully
- [ ] Call engagement was logged

### Server
- [ ] Server is deployed and accessible
- [ ] Health check returns healthy
- [ ] SSL certificate is valid (HTTPS)
- [ ] Logs are being captured

### Testing
- [ ] After-hours call works end-to-end
- [ ] Business hours forwarding works
- [ ] Fallback to AI works when human doesn't answer
- [ ] HubSpot data is accurate

---

## Maintenance

### Regular Tasks

- **Weekly**: Review call logs in HubSpot
- **Monthly**: Check Vapi and Twilio usage/costs
- **Quarterly**: Review and update AI prompts if needed

### Monitoring

Set up alerts for:
- Server downtime
- High error rates
- Unusual call volumes

### Updates

```bash
# Update dependencies
npm update

# Check for security vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix
```

---

## Support Resources

- **Vapi Documentation**: [docs.vapi.ai](https://docs.vapi.ai)
- **Twilio Documentation**: [twilio.com/docs](https://www.twilio.com/docs)
- **HubSpot API**: [developers.hubspot.com](https://developers.hubspot.com)
