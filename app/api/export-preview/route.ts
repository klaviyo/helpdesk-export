import { NextRequest, NextResponse } from 'next/server'

type TimePeriod = 'last24hours' | 'lastweek' | 'lastmonth'

interface RequestBody {
  apiKey: string
  createdMetricId: string
  closedMetricId: string
  csatMetricId?: string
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
    console.log(`Preview: Fetching page ${pageCount} for metric ${metricId}`)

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

  return allEvents
}

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json()
    const { apiKey, createdMetricId, closedMetricId, csatMetricId, timePeriod } = body

    console.log('=== Preview Request Started ===')

    if (!apiKey || !createdMetricId || !closedMetricId || !timePeriod) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const startDate = getTimeRange(timePeriod)

    const fetchPromises: Promise<KlaviyoEvent[]>[] = [
      fetchAllEvents(apiKey, createdMetricId, startDate),
      fetchAllEvents(apiKey, closedMetricId, startDate),
    ]

    // Add CSAT fetch if metric ID is provided
    if (csatMetricId) {
      fetchPromises.push(fetchAllEvents(apiKey, csatMetricId, startDate))
    }

    const results = await Promise.all(fetchPromises)
    const createdEvents = results[0]
    const closedEvents = results[1]
    const csatEvents = csatMetricId ? results[2] : []

    console.log(`Preview: ${createdEvents.length} created, ${closedEvents.length} closed${csatMetricId ? `, ${csatEvents.length} CSAT` : ''}`)

    return NextResponse.json({
      createdEvents: createdEvents.map(e => ({
        id: e.id,
        datetime: e.attributes.datetime,
        properties: e.attributes.event_properties
      })),
      closedEvents: closedEvents.map(e => ({
        id: e.id,
        datetime: e.attributes.datetime,
        properties: e.attributes.event_properties
      })),
      csatEvents: csatEvents.map(e => ({
        id: e.id,
        datetime: e.attributes.datetime,
        properties: e.attributes.event_properties
      })),
      summary: {
        createdCount: createdEvents.length,
        closedCount: closedEvents.length,
        csatCount: csatEvents.length,
        timePeriod,
        startDate
      }
    })

  } catch (error) {
    console.error('Preview error:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'An unexpected error occurred',
      },
      { status: 500 }
    )
  }
}
