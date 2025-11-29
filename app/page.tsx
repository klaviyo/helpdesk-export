'use client'

import { useState, useEffect } from 'react'

type TimePeriod = 'last24hours' | 'lastweek' | 'lastmonth'

export default function Home() {
  const [apiKey, setApiKey] = useState('')
  const [createdMetricId, setCreatedMetricId] = useState('')
  const [closedMetricId, setClosedMetricId] = useState('')
  const [csatMetricId, setCsatMetricId] = useState('')
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('last24hours')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [debugInfo, setDebugInfo] = useState<string | null>(null)
  const [pulledEvents, setPulledEvents] = useState<any>(null)

  // Load cached values from localStorage on mount
  useEffect(() => {
    const cached = localStorage.getItem('klaviyo-helpdesk-config')
    if (cached) {
      try {
        const config = JSON.parse(cached)
        if (config.apiKey) setApiKey(config.apiKey)
        if (config.createdMetricId) setCreatedMetricId(config.createdMetricId)
        if (config.closedMetricId) setClosedMetricId(config.closedMetricId)
        if (config.csatMetricId) setCsatMetricId(config.csatMetricId)
        if (config.timePeriod) setTimePeriod(config.timePeriod)
      } catch (e) {
        console.error('Failed to load cached config:', e)
      }
    }
  }, [])

  // Save to localStorage whenever values change
  useEffect(() => {
    const config = {
      apiKey,
      createdMetricId,
      closedMetricId,
      csatMetricId,
      timePeriod,
    }
    localStorage.setItem('klaviyo-helpdesk-config', JSON.stringify(config))
  }, [apiKey, createdMetricId, closedMetricId, csatMetricId, timePeriod])

  const handlePreview = async () => {
    setError(null)
    setPulledEvents(null)
    setLoading(true)

    console.log('Fetching events preview...')

    try {
      const response = await fetch('/api/export-preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey,
          createdMetricId,
          closedMetricId,
          csatMetricId,
          timePeriod,
        }),
      })

      const data = await response.json()
      console.log('Preview response:', data)

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch events')
      }

      setPulledEvents(data)
    } catch (err) {
      console.error('Preview error:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch events')
    } finally {
      setLoading(false)
    }
  }

  const handleDebug = async () => {
    setError(null)
    setDebugInfo(null)
    setPulledEvents(null)
    setLoading(true)

    console.log('Testing Klaviyo API connection...')

    try {
      const response = await fetch('/api/debug', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey,
          createdMetricId,
          closedMetricId,
          csatMetricId,
          timePeriod,
        }),
      })

      const data = await response.json()
      console.log('Debug response:', data)

      if (!response.ok) {
        throw new Error(data.error || 'Debug test failed')
      }

      setDebugInfo(JSON.stringify(data, null, 2))
    } catch (err) {
      console.error('Debug error:', err)
      setError(err instanceof Error ? err.message : 'Debug test failed')
    } finally {
      setLoading(false)
    }
  }

  const handleExportCSAT = async () => {
    setError(null)
    setDebugInfo(null)
    setPulledEvents(null)
    setLoading(true)

    console.log('Starting CSAT export with:', { csatMetricId, timePeriod })

    try {
      const response = await fetch('/api/export-csat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey,
          csatMetricId,
          timePeriod,
        }),
      })

      console.log('CSAT Export response:', response.status, response.statusText)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to export CSAT data')
      }

      const blob = await response.blob()
      console.log('CSAT CSV blob received, size:', blob.size, 'bytes')

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `csat-by-agent-${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      console.log('CSAT export completed successfully')
    } catch (err) {
      console.error('CSAT export error:', err)
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async () => {
    setError(null)
    setDebugInfo(null)
    setPulledEvents(null)
    setLoading(true)

    console.log('Starting export with:', { createdMetricId, closedMetricId, timePeriod })

    try {
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey,
          createdMetricId,
          closedMetricId,
          csatMetricId,
          timePeriod,
        }),
      })

      console.log('Export response:', response.status, response.statusText)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to export data')
      }

      const blob = await response.blob()
      console.log('CSV blob received, size:', blob.size, 'bytes')

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `helpdesk-export-${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      console.log('Export completed successfully')
    } catch (err) {
      console.error('Export error:', err)
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const isFormValid = apiKey && createdMetricId && closedMetricId

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Klaviyo Helpdesk Export
          </h1>
          <p className="text-gray-600">
            Export your helpdesk ticket data to CSV
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
          <div>
            <label
              htmlFor="apiKey"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Klaviyo Private API Key
            </label>
            <input
              id="apiKey"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="pk_..."
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              Your API key is never stored and only used for this request
            </p>
          </div>

          <div>
            <label
              htmlFor="createdMetricId"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Ticket Created Metric ID
            </label>
            <input
              id="createdMetricId"
              type="text"
              value={createdMetricId}
              onChange={(e) => setCreatedMetricId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="metric_id_..."
              required
            />
          </div>

          <div>
            <label
              htmlFor="closedMetricId"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Ticket Closed Metric ID
            </label>
            <input
              id="closedMetricId"
              type="text"
              value={closedMetricId}
              onChange={(e) => setClosedMetricId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="metric_id_..."
              required
            />
          </div>

          <div>
            <label
              htmlFor="csatMetricId"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              CSAT Submitted Metric ID <span className="text-gray-500 text-xs">(Optional)</span>
            </label>
            <input
              id="csatMetricId"
              type="text"
              value={csatMetricId}
              onChange={(e) => setCsatMetricId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="metric_id_..."
            />
            <p className="mt-1 text-xs text-gray-500">
              Include this to export average CSAT per agent
            </p>
          </div>

          <div>
            <label
              htmlFor="timePeriod"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Time Period
            </label>
            <select
              id="timePeriod"
              value={timePeriod}
              onChange={(e) => setTimePeriod(e.target.value as TimePeriod)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="last24hours">Last 24 Hours</option>
              <option value="lastweek">Last Week</option>
              <option value="lastmonth">Last Month</option>
            </select>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
              {error}
            </div>
          )}

          {debugInfo && (
            <div className="bg-green-50 border border-green-200 text-green-900 px-4 py-3 rounded-md text-xs font-mono overflow-auto max-h-48">
              <pre>{debugInfo}</pre>
            </div>
          )}

          <div className="space-y-3">
            <button
              onClick={handlePreview}
              disabled={!isFormValid || loading}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-md font-medium hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Loading...' : 'Preview Events'}
            </button>

            <button
              onClick={handleExport}
              disabled={!isFormValid || loading}
              className="w-full bg-indigo-600 text-white py-2 px-4 rounded-md font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Exporting...' : 'Export Tickets to CSV'}
            </button>

            {csatMetricId && (
              <button
                onClick={handleExportCSAT}
                disabled={!apiKey || !csatMetricId || loading}
                className="w-full bg-purple-600 text-white py-2 px-4 rounded-md font-medium hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Exporting...' : 'Export CSAT Events'}
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-blue-900 mb-2">
            How to find your Metric IDs:
          </h3>
          <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
            <li>Go to Klaviyo &gt; Analytics &gt; Metrics</li>
            <li>Find &quot;Ticket Created&quot; and &quot;Ticket Closed&quot;</li>
            <li>Click on each metric and copy the ID from the URL</li>
          </ol>
        </div>

        {pulledEvents && (
          <div className="mt-6 bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Pulled Events</h2>

            <div className="mb-4 p-4 bg-gray-50 rounded">
              <div className="grid grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="font-semibold">Created Events:</span> {pulledEvents.summary.createdCount}
                </div>
                <div>
                  <span className="font-semibold">Closed Events:</span> {pulledEvents.summary.closedCount}
                </div>
                {pulledEvents.summary.csatCount > 0 && (
                  <div>
                    <span className="font-semibold">CSAT Events:</span> {pulledEvents.summary.csatCount}
                  </div>
                )}
                <div>
                  <span className="font-semibold">Total:</span> {pulledEvents.summary.createdCount + pulledEvents.summary.closedCount + (pulledEvents.summary.csatCount || 0)}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-gray-800 mb-2">Ticket Created Events ({pulledEvents.createdEvents.length})</h3>
                <div className="max-h-60 overflow-auto border rounded">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-100 sticky top-0">
                      <tr>
                        <th className="p-2 text-left">Event ID</th>
                        <th className="p-2 text-left">Date Time</th>
                        <th className="p-2 text-left">Properties</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pulledEvents.createdEvents.slice(0, 50).map((event: any, idx: number) => (
                        <tr key={idx} className="border-t">
                          <td className="p-2 font-mono">{event.id}</td>
                          <td className="p-2">{event.datetime}</td>
                          <td className="p-2 font-mono text-xs">{JSON.stringify(event.properties).substring(0, 100)}...</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-gray-800 mb-2">Ticket Closed Events ({pulledEvents.closedEvents.length})</h3>
                <div className="max-h-60 overflow-auto border rounded">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-100 sticky top-0">
                      <tr>
                        <th className="p-2 text-left">Event ID</th>
                        <th className="p-2 text-left">Date Time</th>
                        <th className="p-2 text-left">Properties</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pulledEvents.closedEvents.slice(0, 50).map((event: any, idx: number) => (
                        <tr key={idx} className="border-t">
                          <td className="p-2 font-mono">{event.id}</td>
                          <td className="p-2">{event.datetime}</td>
                          <td className="p-2 font-mono text-xs">{JSON.stringify(event.properties).substring(0, 100)}...</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {pulledEvents.csatEvents && pulledEvents.csatEvents.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-800 mb-2">CSAT Submitted Events ({pulledEvents.csatEvents.length})</h3>
                  <div className="max-h-60 overflow-auto border rounded">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-100 sticky top-0">
                        <tr>
                          <th className="p-2 text-left">Event ID</th>
                          <th className="p-2 text-left">Date Time</th>
                          <th className="p-2 text-left">Properties</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pulledEvents.csatEvents.slice(0, 50).map((event: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2 font-mono">{event.id}</td>
                            <td className="p-2">{event.datetime}</td>
                            <td className="p-2 font-mono text-xs">{JSON.stringify(event.properties).substring(0, 100)}...</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
