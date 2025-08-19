import { useState, useEffect } from 'react'
import './App.css'

const API_BASE_URL = 'http://localhost:3001'

function App() {
  const [url, setUrl] = useState('')
  const [customShortcode, setCustomShortcode] = useState('')
  const [validity, setValidity] = useState(30)
  const [shortUrls, setShortUrls] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  const [showStats, setShowStats] = useState(false)
  const [selectedStats, setSelectedStats] = useState(null)

  // Fetch all short URLs on component mount
  useEffect(() => {
    fetchShortUrls()
  }, [])

  const fetchShortUrls = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/shorturls`)
      if (response.ok) {
        const data = await response.json()
        setShortUrls(data)
      }
    } catch (error) {
      console.error('Error fetching short URLs:', error)
    }
  }

  const createShortUrl = async (e) => {
    e.preventDefault()
    if (!url) {
      setMessage({ type: 'error', text: 'Please enter a URL' })
      return
    }

    setLoading(true)
    setMessage({ type: '', text: '' })

    try {
      const response = await fetch(`${API_BASE_URL}/shorturls`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url,
          shortcode: customShortcode || undefined,
          validity: parseInt(validity)
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setMessage({ 
          type: 'success', 
          text: `Short URL created successfully! ${data.shortLink}` 
        })
        setUrl('')
        setCustomShortcode('')
        setValidity(30)
        fetchShortUrls() // Refresh the list
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to create short URL' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      setMessage({ type: 'success', text: 'Copied to clipboard!' })
      setTimeout(() => setMessage({ type: '', text: '' }), 2000)
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to copy to clipboard' })
    }
  }

  const fetchStats = async (shortcode) => {
    try {
      const response = await fetch(`${API_BASE_URL}/shorturls/${shortcode}`)
      if (response.ok) {
        const data = await response.json()
        setSelectedStats(data)
        setShowStats(true)
      } else {
        const errorData = await response.json()
        setMessage({ type: 'error', text: errorData.error || 'Failed to fetch statistics' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    }
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString()
  }

  const isExpired = (expiryDate) => {
    return new Date(expiryDate) < new Date()
  }

  return (
    <div className="container">
      <h1>URL Shortener</h1>
      
      {message.text && (
        <div className={message.type}>
          {message.text}
        </div>
      )}

      <div className="card">
        <h2>Create Short URL</h2>
        <form onSubmit={createShortUrl}>
          <div className="form-group">
            <label htmlFor="url">Original URL *</label>
            <input
              type="url"
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="shortcode">Custom Shortcode (optional)</label>
            <input
              type="text"
              id="shortcode"
              value={customShortcode}
              onChange={(e) => setCustomShortcode(e.target.value)}
              placeholder="my-custom-code"
            />
          </div>

          <div className="form-group">
            <label htmlFor="validity">Validity (minutes)</label>
            <select
              id="validity"
              value={validity}
              onChange={(e) => setValidity(e.target.value)}
            >
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>1 hour</option>
              <option value={180}>3 hours</option>
              <option value={720}>12 hours</option>
              <option value={1440}>24 hours</option>
            </select>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Creating...' : 'Create Short URL'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2>Your Short URLs</h2>
        {shortUrls.length === 0 ? (
          <p>No short URLs created yet.</p>
        ) : (
          <ul className="url-list">
            {shortUrls.map((item) => (
              <li key={item.shortcode} className="url-item">
                <h3>{item.shortLink}</h3>
                <p><strong>Original:</strong> {item.originalUrl}</p>
                <p><strong>Clicks:</strong> {item.totalClicks}</p>
                <p><strong>Expires:</strong> {formatDate(item.expiryDate)} 
                  {isExpired(item.expiryDate) && <span style={{color: 'red'}}> (Expired)</span>}
                </p>
                <button 
                  className="copy-button"
                  onClick={() => copyToClipboard(item.shortLink)}
                >
                  Copy Link
                </button>
                <button 
                  className="stats-button"
                  onClick={() => fetchStats(item.shortcode)}
                >
                  View Stats
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showStats && selectedStats && (
        <div className="stats-modal" onClick={() => setShowStats(false)}>
          <div className="stats-content" onClick={(e) => e.stopPropagation()}>
            <button 
              className="close-button"
              onClick={() => setShowStats(false)}
            >
              ×
            </button>
            <h2>URL Statistics</h2>
            <p><strong>Original URL:</strong> {selectedStats.originalUrl}</p>
            <p><strong>Total Clicks:</strong> {selectedStats.totalClicks}</p>
            <p><strong>Created:</strong> {formatDate(selectedStats.creationDate)}</p>
            <p><strong>Expires:</strong> {formatDate(selectedStats.expiryDate)}</p>
            
            <h3>Click History</h3>
            {selectedStats.clickData.length === 0 ? (
              <p>No clicks yet.</p>
            ) : (
              <ul>
                {selectedStats.clickData.map((click, index) => (
                  <li key={index}>
                    <strong>{formatDate(click.timestamp)}</strong><br />
                    Source: {click.source}<br />
                    IP: {click.clientAddress}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default App