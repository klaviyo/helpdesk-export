import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  console.log('=== DEBUG ENDPOINT CALLED ===')

  try {
    const body = await request.json()
    console.log('Request body:', JSON.stringify(body, null, 2))

    // Test a simple Klaviyo API call
    const testUrl = `https://a.klaviyo.com/api/events/?page[size]=1`
    console.log('Making test call to Klaviyo:', testUrl)

    const response = await fetch(testUrl, {
      headers: {
        Authorization: `Klaviyo-API-Key ${body.apiKey}`,
        revision: '2024-10-15',
        Accept: 'application/json',
      },
    })

    console.log('Klaviyo response status:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Klaviyo error:', errorText)
      return NextResponse.json({
        error: `Klaviyo API error: ${response.status}`,
        details: errorText
      }, { status: 500 })
    }

    const data = await response.json()
    console.log('Klaviyo response data:', JSON.stringify(data, null, 2))

    return NextResponse.json({
      success: true,
      message: 'Klaviyo API is reachable',
      eventsCount: data.data?.length || 0,
      sampleEvent: data.data?.[0] || null
    })

  } catch (error) {
    console.error('Debug endpoint error:', error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
