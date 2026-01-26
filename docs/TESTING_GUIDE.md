# AI Voice Receptionist - Testing Guide

This guide covers testing procedures to ensure your AI Voice Receptionist is working correctly.

## Test Scenarios

### Scenario 1: After-Hours Call - Complete Flow

**Purpose**: Verify the AI handles calls correctly during after-hours.

**Prerequisites**:
- Server is running
- Current time is outside business hours (or modify config)
- All integrations are configured

**Steps**:
1. Call the Twilio phone number
2. Listen for AI greeting
3. Provide the following test data:
   - Name: "John Smith"
   - Email: "john.smith@test.com"
   - Pickup ZIP: "90210"
   - Dropoff ZIP: "10001"
   - Vehicle: "2022 Honda Accord"
   - Transport Type: "Open"
   - Timeframe: "Within two weeks"
4. Confirm the details when AI summarizes
5. End the call

**Expected Results**:
- [ ] AI answers within 3 rings
- [ ] AI greets with company name
- [ ] AI collects all information naturally
- [ ] AI confirms details before ending
- [ ] AI mentions human follow-up
- [ ] Call ends gracefully

**HubSpot Verification**:
- [ ] Contact "John Smith" created
- [ ] Phone number populated
- [ ] Email populated
- [ ] All vehicle/transport fields populated
- [ ] Call engagement logged
- [ ] Transcript included in call notes

---

### Scenario 2: Business Hours Call - Forward to Human

**Purpose**: Verify calls are forwarded during business hours.

**Prerequisites**:
- Server is running
- Current time is within business hours
- `FORWARD_PHONE_NUMBER` is set to a phone you can answer

**Steps**:
1. Call the Twilio phone number
2. Listen for forwarding message
3. Answer on the forwarded phone

**Expected Results**:
- [ ] Caller hears "Please hold while we connect you"
- [ ] Call forwards to `FORWARD_PHONE_NUMBER`
- [ ] Call connects successfully

---

### Scenario 3: Business Hours - No Answer Fallback

**Purpose**: Verify fallback to AI when human doesn't answer.

**Prerequisites**:
- Server is running
- Current time is within business hours
- `FORWARD_PHONE_NUMBER` is set but won't be answered

**Steps**:
1. Call the Twilio phone number
2. Let the forwarded call ring (don't answer)
3. Wait for fallback to AI
4. Complete the call with AI

**Expected Results**:
- [ ] Call attempts to forward
- [ ] After timeout, caller hears fallback message
- [ ] AI takes over the call
- [ ] AI collects information normally

---

### Scenario 4: Price Inquiry Handling

**Purpose**: Verify AI does not quote prices.

**Steps**:
1. Call during after-hours
2. When AI asks for information, say "How much does it cost?"
3. Or ask "What's the price for shipping a car?"

**Expected Results**:
- [ ] AI does NOT provide any price
- [ ] AI explains a specialist will provide a quote
- [ ] AI continues collecting information

---

### Scenario 5: Incomplete Information

**Purpose**: Verify AI handles missing information gracefully.

**Steps**:
1. Call during after-hours
2. Provide only partial information:
   - Name: "Jane Doe"
   - Pickup ZIP: "33101"
   - Say "I'm not sure" for other questions
3. Complete the call

**Expected Results**:
- [ ] AI asks clarifying questions
- [ ] AI accepts "not sure" or "I'll decide later" responses
- [ ] AI still confirms what was collected
- [ ] HubSpot contact created with partial data

---

### Scenario 6: Caller Hang-Up

**Purpose**: Verify system handles early hang-ups.

**Steps**:
1. Call during after-hours
2. Provide name only
3. Hang up mid-conversation

**Expected Results**:
- [ ] No errors in server logs
- [ ] Partial data may or may not be saved (depends on when hang-up occurred)
- [ ] System remains stable for next call

---

## API Testing

### Health Check

```bash
# Basic health
curl https://your-domain.com/health

# Expected:
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 3600
}
```

### Detailed Health

```bash
curl https://your-domain.com/health/detailed

# Expected:
{
  "status": "healthy",
  "services": {
    "vapi": { "configured": true },
    "twilio": { "configured": true },
    "hubspot": { "configured": true }
  }
}
```

### Routing Status

```bash
curl https://your-domain.com/webhook/twilio/routing-status

# Expected:
{
  "currentRouting": {
    "destination": "ai",
    "reason": "After business hours",
    "isBusinessHours": false
  },
  "configuration": {
    "timezone": "America/New_York",
    "startTime": "09:00",
    "endTime": "18:00"
  }
}
```

---

## Webhook Testing

### Simulate Vapi End-of-Call

```bash
curl -X POST https://your-domain.com/webhook/vapi \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "type": "end-of-call-report",
      "call": {
        "id": "test-call-123",
        "customer": { "number": "+15551234567" },
        "startedAt": "2024-01-15T10:00:00Z",
        "endedAt": "2024-01-15T10:05:00Z"
      },
      "transcript": [
        { "role": "assistant", "message": "Hello, how can I help?" },
        { "role": "user", "message": "I need to ship a car" }
      ],
      "structuredData": {
        "caller_name": "Test User",
        "pickup_zip": "90210",
        "dropoff_zip": "10001",
        "vehicle_year": "2022",
        "vehicle_make": "Toyota",
        "vehicle_model": "Camry",
        "transport_type": "open",
        "pickup_timeframe": "next week"
      }
    }
  }'
```

---

## Load Testing

For production readiness, test with multiple concurrent calls:

```bash
# Install artillery
npm install -g artillery

# Create test script (artillery.yml)
cat > artillery.yml << 'EOF'
config:
  target: "https://your-domain.com"
  phases:
    - duration: 60
      arrivalRate: 5
scenarios:
  - flow:
      - get:
          url: "/health"
EOF

# Run load test
artillery run artillery.yml
```

---

## Troubleshooting Tests

### Test 1: Vapi Connection

```bash
curl -X GET https://api.vapi.ai/assistant \
  -H "Authorization: Bearer YOUR_VAPI_API_KEY"
```

Should return list of assistants.

### Test 2: Twilio Connection

```bash
curl -X GET "https://api.twilio.com/2010-04-01/Accounts/YOUR_ACCOUNT_SID.json" \
  -u "YOUR_ACCOUNT_SID:YOUR_AUTH_TOKEN"
```

Should return account details.

### Test 3: HubSpot Connection

```bash
curl -X GET "https://api.hubapi.com/crm/v3/objects/contacts?limit=1" \
  -H "Authorization: Bearer YOUR_HUBSPOT_TOKEN"
```

Should return contacts (or empty list).

---

## Test Data Cleanup

After testing, clean up test data:

### HubSpot
1. Go to Contacts
2. Search for test contacts
3. Delete test contacts

### Vapi
1. Go to Dashboard → Calls
2. Review test calls (no deletion needed)

### Twilio
1. Go to Monitor → Logs → Calls
2. Review test calls (no deletion needed)

---

## Checklist Summary

Before going live, complete all tests:

- [ ] Scenario 1: After-hours complete flow
- [ ] Scenario 2: Business hours forwarding
- [ ] Scenario 3: No-answer fallback
- [ ] Scenario 4: Price inquiry handling
- [ ] Scenario 5: Incomplete information
- [ ] Scenario 6: Caller hang-up
- [ ] API health checks
- [ ] Webhook simulation
- [ ] Load testing (optional but recommended)
