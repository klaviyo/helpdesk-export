import { NextRequest, NextResponse } from 'next/server'

type TimePeriod = 'last24hours' | 'lastweek' | 'lastmonth'

interface RequestBody {
  apiKey: string
  createdMetricId: string
  closedMetricId: string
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
  ticketId: string
  eventType: 'Ticket Created' | 'Ticket Closed'
  eventDateTime: string
  eventId: string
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
    console.log(`Fetching page ${pageCount} for metric ${metricId}`)
    console.log('URL:', nextUrl)

    const response = await fetch(nextUrl, {
      headers: {
        Authorization: `Klaviyo-API-Key ${apiKey}`,
        revision: '2024-10-15',
        Accept: 'application/json',
      },
    })

    console.log(`Response status: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('API Error:', errorText)
      throw new Error(
        `Klaviyo API error: ${response.status} - ${errorText}`
      )
    }

    const data: KlaviyoResponse = await response.json()
    console.log(`Received ${data.data.length} events in page ${pageCount}`)
    allEvents.push(...data.data)

    nextUrl = data.links.next || null
  }

  console.log(`Total events fetched for metric ${metricId}: ${allEvents.length}`)
  return allEvents
}

function extractTicketId(event: KlaviyoEvent): string | null {
  const props = event.attributes.event_properties
  return props.ticket_id || props.ticketId || props.id || null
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
    'Ticket ID',
    ...propertyKeysArray,
  ]

  // Build rows with all properties
  const rows = events.map((event) => {
    const baseFields = [
      event.eventId,
      event.eventType,
      event.eventDateTime,
      event.ticketId,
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
    const { apiKey, createdMetricId, closedMetricId, timePeriod } = body

    console.log('=== Export Request Started ===')
    console.log('Time Period:', timePeriod)
    console.log('Created Metric ID:', createdMetricId)
    console.log('Closed Metric ID:', closedMetricId)

    if (!apiKey || !createdMetricId || !closedMetricId || !timePeriod) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const startDate = getTimeRange(timePeriod)
    console.log('Fetching events from:', startDate)

    console.log('Fetching created and closed events...')
    const [createdEvents, closedEvents] = await Promise.all([
      fetchAllEvents(apiKey, createdMetricId, startDate),
      fetchAllEvents(apiKey, closedMetricId, startDate),
    ])

    console.log(`Fetched ${createdEvents.length} created events`)
    console.log(`Fetched ${closedEvents.length} closed events`)

    // Log sample event properties to debug ticket ID extraction
    if (createdEvents.length > 0) {
      console.log('Sample created event properties:', Object.keys(createdEvents[0].attributes.event_properties))
      console.log('Sample created event data:', JSON.stringify(createdEvents[0].attributes.event_properties, null, 2))
    }
    if (closedEvents.length > 0) {
      console.log('Sample closed event properties:', Object.keys(closedEvents[0].attributes.event_properties))
      console.log('Sample closed event data:', JSON.stringify(closedEvents[0].attributes.event_properties, null, 2))
    }

    const eventRows: EventRow[] = []

    // Add all "Ticket Created" events - use event ID as ticket ID if no ticket_id property
    for (const event of createdEvents) {
      const ticketId = extractTicketId(event) || event.id
      eventRows.push({
        ticketId,
        eventType: 'Ticket Created',
        eventDateTime: event.attributes.datetime,
        eventId: event.id,
        eventProperties: event.attributes.event_properties,
      })
    }

    // Add all "Ticket Closed" events - use event ID as ticket ID if no ticket_id property
    for (const event of closedEvents) {
      const ticketId = extractTicketId(event) || event.id
      eventRows.push({
        ticketId,
        eventType: 'Ticket Closed',
        eventDateTime: event.attributes.datetime,
        eventId: event.id,
        eventProperties: event.attributes.event_properties,
      })
    }

    // Sort by ticket ID first, then by event type (Created before Closed)
    eventRows.sort((a, b) => {
      const ticketCompare = a.ticketId.localeCompare(b.ticketId)
      if (ticketCompare !== 0) return ticketCompare

      // If same ticket, "Ticket Created" comes before "Ticket Closed"
      if (a.eventType === 'Ticket Created' && b.eventType === 'Ticket Closed') return -1
      if (a.eventType === 'Ticket Closed' && b.eventType === 'Ticket Created') return 1
      return 0
    })

    console.log(`Total events to export: ${eventRows.length}`)
    console.log(`Created events: ${createdEvents.length}`)
    console.log(`Closed events: ${closedEvents.length}`)
    console.log('Sample rows:', eventRows.slice(0, 4).map(e => `${e.ticketId} - ${e.eventType}`))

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
    console.log('CSV generated successfully')
    console.log('=== Export Request Completed ===\n')

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="helpdesk-export-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error('Export error:', error)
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
