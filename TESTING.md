# Testing the Klaviyo Helpdesk Export App

## Verifying API Calls

The application now includes comprehensive logging to help you see the API calls being made to Klaviyo.

### Where to See the Logs

**Server-side logs (Terminal where `npm run dev` is running):**
- Export request details (metric IDs, time period)
- Each Klaviyo API call URL
- Response status codes
- Number of events fetched per page
- Total events for each metric
- Number of closed tickets found
- CSV generation confirmation

**Client-side logs (Browser Console):**
- Export initiation with parameters
- Response status from the API route
- CSV blob size
- Success or error messages

### How to Test

1. **Start the development server:**
   ```bash
   npm run dev
   ```
   Server will run at http://localhost:3001 (or 3000 if available)

2. **Open your browser console:**
   - Chrome/Edge: F12 or Ctrl+Shift+J (Cmd+Option+J on Mac)
   - Firefox: F12 or Ctrl+Shift+K (Cmd+Option+K on Mac)
   - Safari: Cmd+Option+C

3. **Fill in the form:**
   - Enter your Klaviyo Private API Key (starts with `pk_`)
   - Enter your "Ticket Created" metric ID
   - Enter your "Ticket Closed" metric ID
   - Select a time period

4. **Click "Export to CSV"**

5. **Watch the logs:**
   - In the browser console, you should see:
     ```
     Starting export with: {createdMetricId: "...", closedMetricId: "...", timePeriod: "..."}
     Export response: 200 OK
     CSV blob received, size: XXX bytes
     Export completed successfully
     ```

   - In the terminal (where `npm run dev` is running), you should see:
     ```
     === Export Request Started ===
     Time Period: lastweek
     Created Metric ID: metric_id_...
     Closed Metric ID: metric_id_...
     Fetching events from: 2025-11-21T...
     Fetching created and closed events...
     Fetching page 1 for metric metric_id_...
     URL: https://a.klaviyo.com/api/events/?filter=...
     Response status: 200
     Received XX events in page 1
     Total events fetched for metric metric_id_...: XX
     Fetching page 1 for metric metric_id_...
     URL: https://a.klaviyo.com/api/events/?filter=...
     Response status: 200
     Received XX events in page 1
     Total events fetched for metric metric_id_...: XX
     Fetched XX created events
     Fetched XX closed events
     Found XX closed tickets
     Sample ticket IDs: [...]
     CSV generated successfully
     === Export Request Completed ===
     ```

### Network Tab

You can also verify the API calls in the browser's Network tab:

1. Open DevTools (F12)
2. Go to the "Network" tab
3. Click "Export to CSV"
4. You should see:
   - A POST request to `/api/export` (this is the client → server call)
   - The server-side Klaviyo API calls will NOT appear here (they're made server-side)
   - But you'll see them in the terminal logs

### Expected Flow

```
Browser                    Next.js API Route              Klaviyo API
   |                              |                            |
   |--POST /api/export----------->|                            |
   |   (with credentials)         |                            |
   |                              |                            |
   |                              |--GET events (Created)----->|
   |                              |<--Events data--------------|
   |                              |                            |
   |                              |--GET events (Closed)------>|
   |                              |<--Events data--------------|
   |                              |                            |
   |                              |--GET next page (if any)--->|
   |                              |<--More events--------------|
   |                              |                            |
   |<--CSV file-------------------|                            |
   |   (download starts)          |                            |
```

### Troubleshooting

If you don't see any Klaviyo API calls in the terminal:

1. **Check that the form is submitted:**
   - Look for "Starting export with:" in the browser console
   - Look for "=== Export Request Started ===" in the terminal

2. **Check for errors:**
   - Red error message in the UI
   - Error logs in browser console
   - Error logs in terminal

3. **Verify credentials:**
   - API key format: `pk_...`
   - Metric ID format: Should match what you see in Klaviyo URLs

4. **Common issues:**
   - **401 Unauthorized**: Invalid API key
   - **404 Not Found**: Invalid metric IDs
   - **No events found**: No tickets in the selected time period
   - **CORS errors**: Should NOT happen (API calls are server-side)

### Sample Successful Output

Terminal should show something like:
```
=== Export Request Started ===
Time Period: lastweek
Created Metric ID: metric_id_abc123
Closed Metric ID: metric_id_xyz789
Fetching events from: 2025-11-21T20:45:00.000Z
Fetching created and closed events...
Fetching page 1 for metric metric_id_abc123
URL: https://a.klaviyo.com/api/events/?filter=greater-than(datetime,2025-11-21T20:45:00.000Z),equals(metric_id,"metric_id_abc123")&page[size]=100
Response status: 200
Received 45 events in page 1
Total events fetched for metric metric_id_abc123: 45
Fetching page 1 for metric metric_id_xyz789
URL: https://a.klaviyo.com/api/events/?filter=greater-than(datetime,2025-11-21T20:45:00.000Z),equals(metric_id,"metric_id_xyz789")&page[size]=100
Response status: 200
Received 38 events in page 1
Total events fetched for metric metric_id_xyz789: 38
Fetched 45 created events
Fetched 38 closed events
Total events to export: 83
Created events: 45
Closed events: 38
Sample rows: [ 'ticket_123 - Ticket Created', 'ticket_123 - Ticket Closed', 'ticket_124 - Ticket Created', 'ticket_124 - Ticket Closed' ]
Total unique event properties: 12
Event property keys: [ 'agent_id', 'customer_email', 'customer_name', 'priority', 'resolution_time', 'subject', 'tags', 'ticket_id', 'ticket_status', 'ticket_type', 'updated_at', 'url' ]
CSV generated successfully
=== Export Request Completed ===
```

This proves that:
1. ✅ The API calls are being made
2. ✅ Klaviyo is responding with data
3. ✅ Events are being processed (each event becomes a row)
4. ✅ CSV is being generated with all events
