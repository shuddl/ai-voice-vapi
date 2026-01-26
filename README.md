# AI Voice Receptionist for Auto Transport

A production-ready AI-powered voice receptionist system that handles inbound phone calls, collects vehicle transport details, and logs everything into HubSpot CRM. Built with Vapi, Twilio, and HubSpot.

## Features

- **24/7 Call Handling**: AI receptionist answers calls during after-hours
- **Natural Conversations**: Human-like voice interactions powered by Vapi
- **Smart Routing**: Automatic call forwarding during business hours
- **CRM Integration**: Seamless HubSpot contact and call logging
- **Data Collection**: Captures all vehicle transport details
- **No Price Quoting**: AI is configured to never quote prices
- **Call Recording**: Full transcripts and recordings logged to HubSpot

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Twilio        │────▶│   Webhook       │────▶│   HubSpot       │
│   (Telephony)   │     │   Server        │     │   (CRM)         │
└─────────────────┘     └────────┬────────┘     └─────────────────┘
                                 │
                                 ▼
                        ┌─────────────────┐
                        │   Vapi          │
                        │   (AI Voice)    │
                        └─────────────────┘
```

## Prerequisites

- Node.js 18+ 
- npm or yarn
- Vapi account ([dashboard.vapi.ai](https://dashboard.vapi.ai))
- Twilio account ([twilio.com](https://www.twilio.com))
- HubSpot account with API access ([hubspot.com](https://www.hubspot.com))

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd ai-voice-receptionist
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Vapi Configuration
VAPI_API_KEY=your_vapi_api_key
VAPI_ASSISTANT_ID=  # Will be set after running setup

# Twilio Configuration
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890
FORWARD_PHONE_NUMBER=+1234567890

# HubSpot Configuration
HUBSPOT_ACCESS_TOKEN=your_hubspot_access_token

# Business Hours (Eastern Time)
BUSINESS_HOURS_START=09:00
BUSINESS_HOURS_END=18:00
BUSINESS_DAYS=1,2,3,4,5
TIMEZONE=America/New_York

# Company Configuration
COMPANY_NAME=Your Auto Transport Company
WEBHOOK_BASE_URL=https://your-domain.com
```

### 3. Run Setup Scripts

```bash
# Create HubSpot custom properties
npm run setup:hubspot

# Create Vapi AI assistant
npm run setup:vapi

# Configure Twilio webhooks
npm run setup:twilio
```

### 4. Start the Server

```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

### 5. Verify Setup

```bash
node scripts/test-setup.js
```

## Deployment Options

### Option 1: Docker

```bash
# Build and run
docker-compose up -d

# View logs
docker-compose logs -f
```

### Option 2: Cloud Platforms

**Railway:**
```bash
railway login
railway init
railway up
```

**Render:**
1. Connect your GitHub repository
2. Set environment variables
3. Deploy

**AWS/GCP/Azure:**
Use the provided Dockerfile for container deployment.

### Option 3: Traditional VPS

```bash
# Install PM2
npm install -g pm2

# Start with PM2
pm2 start src/server.js --name ai-receptionist

# Save PM2 configuration
pm2 save
pm2 startup
```

## Configuration Details

### Business Hours

Configure when calls should be forwarded to humans vs. AI:

```env
BUSINESS_HOURS_START=09:00    # 24-hour format
BUSINESS_HOURS_END=18:00
BUSINESS_DAYS=1,2,3,4,5       # 0=Sunday, 6=Saturday
TIMEZONE=America/New_York
```

### HubSpot Custom Properties

The setup script creates these custom contact properties:

| Property | Type | Description |
|----------|------|-------------|
| pickup_zip | Text | Pickup location ZIP code |
| dropoff_zip | Text | Dropoff location ZIP code |
| vehicle_year | Text | Vehicle year |
| vehicle_make | Text | Vehicle manufacturer |
| vehicle_model | Text | Vehicle model |
| transport_type | Dropdown | Open or Enclosed |
| pickup_timeframe | Text | Desired pickup date/range |
| last_ai_call_date | Date | Last AI receptionist call |

### Vapi Assistant Configuration

The AI assistant is configured to:
- Greet callers professionally
- Collect all required transport information
- Never quote prices
- Confirm details before ending calls
- Inform callers about human follow-up

Edit `config/vapi-assistant.json` to customize the conversation flow.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Service information |
| `/health` | GET | Basic health check |
| `/health/detailed` | GET | Detailed service status |
| `/health/ready` | GET | Readiness probe |
| `/health/live` | GET | Liveness probe |
| `/webhook/vapi` | POST | Vapi event webhooks |
| `/webhook/twilio/voice` | POST | Incoming call handler |
| `/webhook/twilio/status` | POST | Call status updates |
| `/webhook/twilio/routing-status` | GET | Current routing info |

## Data Flow

### Incoming Call (After Hours)

1. Call arrives at Twilio phone number
2. Twilio sends webhook to `/webhook/twilio/voice`
3. Server checks business hours → routes to Vapi
4. Vapi AI conducts conversation
5. On call end, Vapi sends webhook to `/webhook/vapi`
6. Server processes call data
7. Contact created/updated in HubSpot
8. Call engagement logged with transcript

### Incoming Call (Business Hours)

1. Call arrives at Twilio phone number
2. Twilio sends webhook to `/webhook/twilio/voice`
3. Server checks business hours → forwards to human
4. If no answer, falls back to AI

## Monitoring

### Health Checks

```bash
# Basic health
curl https://your-domain.com/health

# Detailed status
curl https://your-domain.com/health/detailed
```

### Logs

Logs are written to:
- Console (always)
- `logs/combined.log` (production)
- `logs/error.log` (production, errors only)

### HubSpot Dashboard

View AI-captured leads:
1. Go to Contacts
2. Filter by `Last AI Call Date` is known
3. Or search for calls with "AI Receptionist" in notes

## Troubleshooting

### Common Issues

**Calls not routing to AI:**
- Verify `WEBHOOK_BASE_URL` is publicly accessible
- Check Twilio phone number webhook configuration
- Ensure server is running

**HubSpot contacts not created:**
- Verify `HUBSPOT_ACCESS_TOKEN` has correct scopes
- Check server logs for API errors
- Run `npm run setup:hubspot` to create properties

**AI not collecting information:**
- Check Vapi dashboard for assistant status
- Verify `VAPI_ASSISTANT_ID` is correct
- Review assistant configuration in `config/vapi-assistant.json`

### Debug Mode

```bash
# Enable debug logging
LOG_LEVEL=debug npm start
```

## Security Considerations

- Store all credentials in environment variables
- Use HTTPS for webhook URLs
- Implement webhook signature validation in production
- Regularly rotate API keys
- Review HubSpot API scopes (principle of least privilege)

## Cost Estimates

| Service | Estimated Cost |
|---------|---------------|
| Vapi | ~$0.05-0.10/min |
| Twilio | ~$0.01/min + $1-2/mo for number |
| HubSpot | Free tier available |
| Hosting | $5-20/mo (varies by provider) |

**Example:** 100 calls/month × 3 min avg = ~$20-35/month total

## Support

For issues with:
- **Vapi**: [docs.vapi.ai](https://docs.vapi.ai)
- **Twilio**: [twilio.com/docs](https://www.twilio.com/docs)
- **HubSpot**: [developers.hubspot.com](https://developers.hubspot.com)

## License

MIT License - See LICENSE file for details.
