# CSV Export Format

## Overview

The exported CSV file contains **one row per event** (both "Ticket Created" and "Ticket Closed" events), with **all event properties dynamically included as columns**.

## Column Structure

### Fixed Columns (Always Present)

These columns appear at the beginning of every CSV export:

1. **Event ID** - The unique Klaviyo event identifier
2. **Event Type** - Either "Ticket Created" or "Ticket Closed"
3. **Event Date Time** - ISO 8601 timestamp of when the event occurred
4. **Ticket ID** - The unique ticket identifier (extracted from event properties)

### Dynamic Columns

After the fixed columns, the CSV includes **all unique event properties** found across your events. These columns are:

- **Automatically detected** from your Klaviyo event data
- **Sorted alphabetically** for consistency
- **Empty** for events that don't have that particular property

Common event properties you might see (varies by your setup):
- `customer_email`
- `customer_name`
- `agent_id`
- `agent_name`
- `subject`
- `priority`
- `status`
- `tags`
- `resolution_time`
- `category`
- `url`
- And any other custom properties you track

## Example

### If your events have these properties:
- Ticket Created events: `ticket_id`, `customer_email`, `subject`, `priority`
- Ticket Closed events: `ticket_id`, `customer_email`, `resolution_time`, `closed_by`

### Your CSV will look like:

```csv
Event ID,Event Type,Event Date Time,Ticket ID,closed_by,customer_email,priority,resolution_time,subject,ticket_id
"evt_001","Ticket Created","2025-11-28T10:00:00.000Z","TKT-001","","user@example.com","high","","Login issue","TKT-001"
"evt_002","Ticket Closed","2025-11-28T12:00:00.000Z","TKT-001","agent@company.com","user@example.com","","2h 0m","","TKT-001"
"evt_003","Ticket Created","2025-11-28T11:00:00.000Z","TKT-002","","jane@example.com","normal","","Password reset","TKT-002"
"evt_004","Ticket Closed","2025-11-28T11:30:00.000Z","TKT-002","agent@company.com","jane@example.com","","30m","","TKT-002"
```

Notice:
- All unique properties from both event types become columns
- Empty values `""` appear when a property doesn't exist on an event
- Events are sorted by Ticket ID, with Created events before Closed events

## Sorting

The CSV rows are sorted in the following order:

1. **Primary sort**: Ticket ID (alphabetical)
2. **Secondary sort**: Event Type (Created before Closed for the same ticket)

This ensures that all events for the same ticket appear together, making it easy to analyze ticket lifecycles.

## Special Cases

### Complex Property Values

If an event property contains an object or array, it will be:
- **Converted to JSON string** in the CSV cell
- **Wrapped in quotes** to maintain CSV integrity

Example:
```csv
Event ID,Event Type,Event Date Time,Ticket ID,tags
"evt_001","Ticket Created","2025-11-28T10:00:00.000Z","TKT-001","[""urgent"",""billing""]"
```

### Missing Properties

If an event doesn't have a particular property that exists on other events:
- The cell will be **empty** (empty string `""`)
- This is normal and expected, as different event types may have different properties

### Ticket ID Detection

The Ticket ID is extracted from event properties using this priority:
1. `ticket_id`
2. `ticketId`
3. `id`

Make sure your Klaviyo events include one of these properties.

## Using the CSV

### In Excel or Google Sheets

1. Open the CSV file
2. Use filters on column headers to analyze data
3. Create pivot tables to summarize ticket metrics
4. Calculate time-to-resolution by matching Created and Closed events

### In Data Analysis Tools

The CSV is compatible with:
- Python pandas: `pd.read_csv('export.csv')`
- R: `read.csv('export.csv')`
- SQL databases: Import as table
- Business Intelligence tools: Direct import

### Common Analyses

**Calculate resolution time:**
```python
import pandas as pd

df = pd.read_csv('export.csv')
created = df[df['Event Type'] == 'Ticket Created']
closed = df[df['Event Type'] == 'Ticket Closed']
merged = created.merge(closed, on='Ticket ID', suffixes=('_created', '_closed'))
merged['resolution_hours'] = (
    pd.to_datetime(merged['Event Date Time_closed']) -
    pd.to_datetime(merged['Event Date Time_created'])
).dt.total_seconds() / 3600
```

**Count open vs closed tickets:**
```python
events_by_type = df['Event Type'].value_counts()
print(events_by_type)
```

**Analyze by priority:**
```python
priority_counts = df[df['Event Type'] == 'Ticket Created']['priority'].value_counts()
print(priority_counts)
```

## Logging

When you export, the terminal will show:
- Total number of events being exported
- Count of Created vs Closed events
- **List of all property keys** that will become columns
- Number of unique properties detected

This helps you verify all your data is being captured.
