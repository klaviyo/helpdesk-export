import { NextRequest, NextResponse } from 'next/server'

type TimePeriod = 'last24hours' | 'lastweek' | 'lastmonth'

interface RequestBody {
  apiKey: string
  csatMetricId: string
  timePeriod: TimePeriod
}

interface KlaviyoEvent {
  type: string
  id: string
  attributes: {
    timestamp: number
    event_properties: Record<string, any>
    datetime: string
    uuid: string
  }
}

interface KlaviyoResponse {
  data: KlaviyoEvent[]
  links: {
    self: string
    next?: string
    prev?: string
  }
}

interface EventRow {
  eventId: string
  eventType: string
  eventDateTime: string
  eventProperties: Record<string, any>
}

function getTimeRange(period: TimePeriod): string {
  const now = new Date()
  let startDate: Date

  switch (period) {
    case 'last24hours':
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000)
      break
    case 'lastweek':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      break
    case 'lastmonth':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      break
  }

  return startDate.toISOString()
}

async function fetchAllEvents(
  apiKey: string,
  metricId: string,
  startDate: string
): Promise<KlaviyoEvent[]> {
  const allEvents: KlaviyoEvent[] = []
  let nextUrl: string | null = `https://a.klaviyo.com/api/events/?filter=greater-than(datetime,${startDate}),equals(metric_id,"${metricId}")&page[size]=100`
  let pageCount = 0

  while (nextUrl) {
    pageCount++
    console.log(`CSAT: Fetching page ${pageCount} for metric ${metricId}`)

    const response = await fetch(nextUrl, {
      headers: {
        Authorization: `Klaviyo-API-Key ${apiKey}`,
        revision: '2024-10-15',
        Accept: 'application/json',
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Klaviyo API error: ${response.status} - ${errorText}`)
    }

    const data: KlaviyoResponse = await response.json()
    allEvents.push(...data.data)

    nextUrl = data.links.next || null
  }

  console.log(`CSAT: Total events fetched: ${allEvents.length}`)
  return allEvents
}

function generateCSV(events: EventRow[]): string {
  // Collect all unique property keys from all events
  const allPropertyKeys = new Set<string>()
  events.forEach((event) => {
    Object.keys(event.eventProperties).forEach((key) => {
      allPropertyKeys.add(key)
    })
  })

  const propertyKeysArray = Array.from(allPropertyKeys).sort()

  // Build headers: base fields + all property keys
  const headers = [
    'Event ID',
    'Event Type',
    'Event Date Time',
    ...propertyKeysArray,
  ]

  // Build rows with all properties
  const rows = events.map((event) => {
    const baseFields = [
      event.eventId,
      event.eventType,
      event.eventDateTime,
    ]

    const propertyValues = propertyKeysArray.map((key) => {
      const value = event.eventProperties[key]
      if (value === null || value === undefined) return ''
      if (typeof value === 'object') return JSON.stringify(value)
      return String(value)
    })

    return [...baseFields, ...propertyValues]
  })

  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n')

  return csvContent
}

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json()
    const { apiKey, csatMetricId, timePeriod } = body

    console.log('=== CSAT Export Request Started ===')
    console.log('CSAT Metric ID:', csatMetricId)
    console.log('Time Period:', timePeriod)

    if (!apiKey || !csatMetricId || !timePeriod) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const startDate = getTimeRange(timePeriod)
    console.log('Fetching CSAT events from:', startDate)

    const csatEvents = await fetchAllEvents(apiKey, csatMetricId, startDate)
    console.log(`Fetched ${csatEvents.length} CSAT events`)

    // Log sample event to debug property extraction
    if (csatEvents.length > 0) {
      console.log('Sample CSAT event properties:', Object.keys(csatEvents[0].attributes.event_properties))
      console.log('Sample CSAT event data:', JSON.stringify(csatEvents[0].attributes.event_properties, null, 2))
    }

    const eventRows: EventRow[] = []

    // Add all CSAT events as rows
    for (const event of csatEvents) {
      eventRows.push({
        eventId: event.id,
        eventType: 'CSAT Submitted',
        eventDateTime: event.attributes.datetime,
        eventProperties: event.attributes.event_properties,
      })
    }

    // Sort by datetime
    eventRows.sort((a, b) => a.eventDateTime.localeCompare(b.eventDateTime))

    console.log(`Total CSAT events to export: ${eventRows.length}`)

    // Log all unique property keys
    const allPropertyKeys = new Set<string>()
    eventRows.forEach((event) => {
      Object.keys(event.eventProperties).forEach((key) => {
        allPropertyKeys.add(key)
      })
    })
    console.log(`Total unique event properties: ${allPropertyKeys.size}`)
    console.log('Event property keys:', Array.from(allPropertyKeys).sort())

    const csv = generateCSV(eventRows)
    console.log('CSAT CSV generated successfully')
    console.log('=== CSAT Export Request Completed ===\n')

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="csat-events-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error('CSAT Export error:', error)
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'An unexpected error occurred',
      },
      { status: 500 }
    )
  }
}
