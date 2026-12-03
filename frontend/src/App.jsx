import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

const API = '/api'
const money = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
}).format(Number(value) || 0)

function Icon({ name, size = 20 }) {
  const paths = {
    bolt: <><path d="m13 2-3 8h7l-6 12 1-9H5l8-11Z" /></>,
    meter: <><rect x="4" y="2.5" width="16" height="19" rx="3" /><rect x="7.5" y="6" width="9" height="5" rx="1" /><path d="M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h.01M16 18h.01" /><path d="m13 6-2 3h2l-1 2" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" /></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M4 16v4h16v-4" /></>,
    camera: <><path d="M14 5h-4L8 7H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2-2Z" /><circle cx="12" cy="13" r="3.5" /></>,
    expand: <><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    arrow: <><path d="M5 12h14m-7-7 7 7-7 7" /></>,
    trash: <><path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6" /></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 17v4h14v-4" /></>,
    printer: <><path d="M6 9V3h12v6M6 18H4V9h16v9h-2" /><path d="M6 14h12v7H6z" /><path d="M17 11h.01" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function ImageUpload({ label, file, onChange, busy, result, inputId, reading, correctionRequired, onReadingCorrection }) {
  const uploadInput = useRef(null)
  const cameraInput = useRef(null)
  const videoRef = useRef(null)
  const cameraStream = useRef(null)
  const cameraRequestId = useRef(0)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraBusy, setCameraBusy] = useState(false)
  const [cameraError, setCameraError] = useState('')

  useEffect(() => {
    if (cameraOpen && cameraStream.current && videoRef.current) {
      videoRef.current.srcObject = cameraStream.current
    }
  }, [cameraOpen, cameraBusy])

  useEffect(() => () => {
    cameraRequestId.current += 1
    cameraStream.current?.getTracks().forEach((track) => track.stop())
  }, [])

  function closeCamera() {
    cameraRequestId.current += 1
    cameraStream.current?.getTracks().forEach((track) => track.stop())
    cameraStream.current = null
    setCameraOpen(false)
    setCameraBusy(false)
    setCameraError('')
  }

  async function startCamera() {
    setCameraOpen(true)
    setCameraBusy(true)
    setCameraError('')
    const requestId = ++cameraRequestId.current
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera preview is not available in this browser. Use your device camera or upload a photo instead.')
      setCameraBusy(false)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      })
      if (cameraRequestId.current !== requestId) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      cameraStream.current = stream
    } catch (cause) {
      if (cameraRequestId.current !== requestId) return
      const detail = cause.name === 'NotAllowedError' || cause.name === 'SecurityError'
        ? 'Camera permission was denied. Allow camera access, or use your device camera or upload a photo.'
        : cause.name === 'NotFoundError'
          ? 'No camera was found. Connect a camera, or upload a meter photo instead.'
          : `Could not start the camera: ${cause.message || 'unknown camera error'}. Use your device camera or upload a photo instead.`
      setCameraError(detail)
    } finally {
      if (cameraRequestId.current === requestId) setCameraBusy(false)
    }
  }

  function capturePhoto() {
    const video = videoRef.current
    if (!video?.videoWidth || !video.videoHeight) {
      setCameraError('The camera is still starting. Wait a moment, then try again.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('This browser could not capture the photo. Use your device camera or upload a photo instead.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('The photo could not be captured. Please try again.')
        return
      }
      const photo = new File([blob], `meter-${label.toLowerCase().replaceAll(' ', '-')}-${Date.now()}.jpg`, { type: 'image/jpeg' })
      closeCamera()
      onChange(photo)
    }, 'image/jpeg', 0.92)
  }

  return (
    <div className="upload-card">
      <div className="upload-card-head">
        <div className="upload-icon"><Icon name="image" size={18} /></div>
        <div><h3>{label} reading</h3><span>Meter photo · JPG, PNG</span></div>
        <span className="step-pill">{label === 'Previous month' ? '01' : '02'}</span>
      </div>
      <label
        className={`upload-drop ${file ? 'has-image' : ''}`}
        htmlFor={inputId}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          onChange(event.dataTransfer.files?.[0] || null)
        }}
      >
        {file ? <img src={file.preview} alt={`${label} meter preview`} onClick={(event) => { event.preventDefault(); setPreviewOpen(true) }} /> : (
          <span className="upload-prompt">
            <span className="upload-cloud"><Icon name="upload" size={20} /></span>
            <strong>Drop your photo here</strong>
            <span>or <em>browse files</em></span>
          </span>
        )}
        <input id={inputId} type="file" accept="image/*" onClick={(event) => { event.currentTarget.value = '' }} onChange={(event) => onChange(event.target.files?.[0] || null)} />
      </label>
      <div className="photo-actions">
        <button type="button" className="photo-action" onClick={() => uploadInput.current?.click()}><Icon name="upload" size={14} /> Upload photo</button>
        <button type="button" className="photo-action" onClick={startCamera}><Icon name="camera" size={14} /> Take photo</button>
        {file && <button type="button" className="photo-action photo-action-preview" onClick={() => setPreviewOpen(true)}><Icon name="expand" size={13} /> View full photo</button>}
      </div>
      <input ref={uploadInput} className="camera-input" type="file" accept="image/*" onClick={(event) => { event.currentTarget.value = '' }} onChange={(event) => onChange(event.target.files?.[0] || null)} />
      <input ref={cameraInput} className="camera-input" type="file" accept="image/*" capture="environment" onClick={(event) => { event.currentTarget.value = '' }} onChange={(event) => onChange(event.target.files?.[0] || null)} />
      <p className="photo-tip">Frame the full meter display. Keep every digit inside the photo, sharp, and well lit.</p>
      {file && <div className="file-name"><span>{file.file.name}</span><button type="button" className="text-button" onClick={() => onChange(null)}>Remove</button></div>}
      <div className={`ocr-button auto-status ${busy ? 'scanning' : result?.suggestion && result.confidence >= 0.9 ? 'detected' : result ? 'uncertain' : ''}`} role="status">
        <span>{busy ? <span className="spinner" /> : <Icon name={result?.suggestion && result.confidence >= 0.9 ? 'check' : 'bolt'} size={16} />}</span>
        {busy ? 'Automatically reading meter…' : result?.suggestion && result.confidence >= 0.9 ? 'Meter reading detected' : result ? 'Reading unclear — retake photo' : file ? 'Photo uploaded — reading starts automatically' : 'Upload a photo to detect the reading'}
      </div>
      {result && <div className={`detected-reading ${result.suggestion && result.confidence >= 0.9 ? 'is-ready' : 'is-uncertain'}`}>
        <span>{result.suggestion && result.confidence >= 0.9 ? 'DETECTED METER READING' : 'METER READING'}</span>
        <strong>{result.suggestion && result.confidence >= 0.9 ? <>{result.suggestion} <small>kWh</small></> : 'Retake a clearer photo'}</strong>
        <em>{result.suggestion && result.confidence >= 0.9 ? `${Math.round(result.confidence * 100)}% OCR confidence · check every digit before saving` : result.message || 'The reading was not clear enough to calculate.'}</em>
      </div>}
      {correctionRequired && <label className="reading-correction">
        <span>{result?.suggestion ? 'Confirm or correct the detected reading' : 'Enter the reading shown on the meter'}</span>
        <input type="number" min="0" step="0.001" value={reading} onChange={(event) => onReadingCorrection(event.target.value)} onBlur={(event) => onReadingCorrection(event.target.value)} aria-label={`${label} meter reading correction`} />
      </label>}
      {cameraOpen && <div className="camera-modal" role="dialog" aria-modal="true" aria-label={`Take ${label.toLowerCase()} meter photo`} onClick={closeCamera}>
        <div className="camera-modal-card" onClick={(event) => event.stopPropagation()}>
          <div className="camera-modal-head">
            <div><strong>Take meter photo</strong><span>Keep the full meter display in frame.</span></div>
            <button type="button" className="photo-modal-close" onClick={closeCamera} aria-label="Close camera"><Icon name="close" size={18} /></button>
          </div>
          {cameraBusy ? <div className="camera-message"><span className="spinner" /> Connecting to camera…</div>
            : cameraError ? <div className="camera-error" role="alert">{cameraError}</div>
              : <div className="camera-video-wrap"><video ref={videoRef} autoPlay playsInline muted aria-label="Live meter camera preview" /><span className="camera-frame" /></div>}
          <div className="camera-modal-actions">
            {cameraError
              ? <><button type="button" className="secondary-button" onClick={() => { closeCamera(); cameraInput.current?.click() }}><Icon name="camera" size={15} /> Use device camera</button><button type="button" className="primary-button" onClick={() => { closeCamera(); uploadInput.current?.click() }}><Icon name="upload" size={15} /> Upload photo</button></>
              : <><button type="button" className="secondary-button" onClick={closeCamera}>Cancel</button><button type="button" className="primary-button camera-capture-button" onClick={capturePhoto} disabled={cameraBusy}><Icon name="camera" size={16} /> Capture photo</button></>}
          </div>
        </div>
      </div>}
      {previewOpen && file && <div className="photo-modal" role="dialog" aria-modal="true" aria-label={`${label} meter photo`} onClick={() => setPreviewOpen(false)}>
        <div className="photo-modal-card" onClick={(event) => event.stopPropagation()}>
          <div className="photo-modal-head"><strong>{label} meter photo</strong><button type="button" className="photo-modal-close" onClick={() => setPreviewOpen(false)} aria-label="Close photo"><Icon name="close" size={18} /></button></div>
          <img src={file.preview} alt={`${label} meter photo, full image`} />
          <span>Check the complete meter display before confirming the reading.</span>
        </div>
      </div>}
    </div>
  )
}

function App() {
  const [today] = useState(() => new Date())
  const [settings, setSettings] = useState({ pg_name: 'Happy Home', default_rate: '8.00' })
  const [pgName, setPgName] = useState('Happy Home')
  const [rate, setRate] = useState('8.00')
  const [room, setRoom] = useState('')
  const [tenant, setTenant] = useState('')
  const [month, setMonth] = useState(() => today.toISOString().slice(0, 7))
  const [previous, setPrevious] = useState('')
  const [current, setCurrent] = useState('')
  const [previousFile, setPreviousFile] = useState(null)
  const [currentFile, setCurrentFile] = useState(null)
  const [ocrBusy, setOcrBusy] = useState({ previous: false, current: false })
  const [ocrResults, setOcrResults] = useState({ previous: null, current: null })
  const [readingCorrections, setReadingCorrections] = useState({ previous: false, current: false })
  const [calculating, setCalculating] = useState(false)
  const ocrRequestId = useRef({ previous: 0, current: 0 })
  const autoCalculationKey = useRef('')
  const [history, setHistory] = useState([])
  const [calculation, setCalculation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [openingPdf, setOpeningPdf] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const monthLabel = useMemo(() => {
    const [year, monthNumber] = month.split('-')
    const monthName = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(monthNumber) - 1]
    return monthName ? `${monthName} ${year}` : month
  }, [month])

  const previousValue = Number(previous)
  const currentValue = Number(current)
  const readingsAreNumeric = previous !== '' && current !== ''
    && Number.isFinite(previousValue)
    && Number.isFinite(currentValue)
  const readingMismatch = readingsAreNumeric && currentValue < previousValue
  const readingScaleMismatch = readingsAreNumeric
    && previousValue > 0
    && currentValue > 0
    && Math.max(previousValue, currentValue) / Math.min(previousValue, currentValue) >= 1000
  const readingNeedsManualReview = readingMismatch
    || (readingScaleMismatch && !(readingCorrections.previous && readingCorrections.current))
  const calculationMatchesInputs = Boolean(calculation)
    && Number(calculation.previous_reading) === previousValue
    && Number(calculation.current_reading) === currentValue
    && Number(calculation.rate_per_unit) === Number(rate)
  const existingBillForSelection = history.find((bill) =>
    bill.room_number === room.trim() && bill.billing_month.slice(0, 7) === month
  )
  const receiptActionsReady = Boolean(previousFile && currentFile)
    && readingsAreNumeric
    && !readingNeedsManualReview
    && Number(rate) > 0
    && Boolean(room.trim())
    && !ocrBusy.previous
    && !ocrBusy.current
    && !calculating
    && calculationMatchesInputs
  let receiptActionHint = ''
  if (!previousFile || !currentFile) receiptActionHint = 'Upload both meter photos to calculate the bill and enable saving or printing.'
  else if (ocrBusy.previous || ocrBusy.current) receiptActionHint = 'Reading your meter photos…'
  else if (readingMismatch) receiptActionHint = `Current reading (${currentValue.toLocaleString('en-IN')}) is less than previous reading (${previousValue.toLocaleString('en-IN')}). Correct the current meter reading in its photo card before saving or printing.`
  else if (readingNeedsManualReview) receiptActionHint = 'Check both meter readings in the photo cards and confirm or correct them before saving or printing.'
  else if (!rate || Number(rate) <= 0) receiptActionHint = 'Enter a unit rate greater than ₹0 to calculate the bill.'
  else if (!readingsAreNumeric) receiptActionHint = 'Enter or correct both readings in the photo cards before saving or printing.'
  else if (calculating) receiptActionHint = 'Calculating your bill…'
  else if (!room.trim()) receiptActionHint = 'Enter a room number in Bill details to enable saving or printing.'
  else if (existingBillForSelection) receiptActionHint = 'A bill already exists for this room and month. Saving will update that bill.'
  else if (!calculationMatchesInputs) receiptActionHint = 'Wait for the bill calculation to finish before saving or printing.'

  async function request(url, options = {}) {
    const response = await fetch(url, options)
    if (!response.ok) {
      let detail = `Request failed (${response.status})`
      try {
        const body = await response.json()
        detail = typeof body === 'object' ? Object.values(body).flat().join(' ') : body
      } catch {
        // Keep the HTTP status when the server does not return JSON.
      }
      throw new Error(detail || `Request failed (${response.status})`)
    }
    return response
  }

  async function refreshHistory() {
    const response = await request(`${API}/bills/`)
    const data = await response.json()
    setHistory(Array.isArray(data) ? data : data.results || [])
  }

  useEffect(() => {
    let active = true
    Promise.all([request(`${API}/settings/`).then((response) => response.json()), request(`${API}/bills/`).then((response) => response.json())])
      .then(([config, bills]) => {
        if (!active) return
        setSettings(config)
        setPgName(config.pg_name)
        setRate(config.default_rate)
        setHistory(Array.isArray(bills) ? bills : bills.results || [])
      })
      .catch((cause) => { if (active) setError(`Could not connect to the billing API: ${cause.message}`) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => () => {
    if (previousFile?.preview) URL.revokeObjectURL(previousFile.preview)
    if (currentFile?.preview) URL.revokeObjectURL(currentFile.preview)
  }, [previousFile, currentFile])

  function chooseFile(side, file) {
    ocrRequestId.current[side] += 1
    autoCalculationKey.current = ''
    setReadingCorrections((old) => ({ ...old, [side]: false }))
    if (!file) {
      if (side === 'previous') setPreviousFile(null)
      else setCurrentFile(null)
      if (side === 'previous') setPrevious('')
      else setCurrent('')
      setOcrResults((old) => ({ ...old, [side]: null }))
      setCalculation(null)
      setOcrBusy((old) => ({ ...old, [side]: false }))
      return
    }
    const next = { file, preview: URL.createObjectURL(file) }
    if (side === 'previous') setPreviousFile(next)
    else setCurrentFile(next)
    if (side === 'previous') setPrevious('')
    else setCurrent('')
    setOcrResults((old) => ({ ...old, [side]: null }))
    setCalculation(null)
    setError('')
    extractReading(side, next)
  }

  function correctReading(side, value) {
    autoCalculationKey.current = ''
    setReadingCorrections((old) => ({ ...old, [side]: true }))
    if (side === 'previous') setPrevious(value)
    else setCurrent(value)
    setCalculation(null)
    setError('')
  }

  async function extractReading(side, selected = side === 'previous' ? previousFile : currentFile) {
    if (!selected) return
    const requestId = ++ocrRequestId.current[side]
    setOcrBusy((old) => ({ ...old, [side]: true }))
    setError('')
    try {
      const body = new FormData()
      body.append('image', selected.file)
      const response = await request(`${API}/ocr/`, { method: 'POST', body })
      const result = await response.json()
      if (ocrRequestId.current[side] !== requestId) return
      setOcrResults((old) => ({ ...old, [side]: result }))
      setReadingCorrections((old) => ({ ...old, [side]: false }))
      if (result.suggestion && result.confidence >= 0.9) {
        if (side === 'previous') setPrevious(result.suggestion)
        else setCurrent(result.suggestion)
      } else if (side === 'previous') {
        setPrevious('')
      } else {
        setCurrent('')
      }
    } catch (cause) {
      if (ocrRequestId.current[side] === requestId) {
        setOcrResults((old) => ({ ...old, [side]: { suggestion: null, confidence: 0, requires_review: true, message: `OCR failed: ${cause.message}. Retake the photo and try again.` } }))
      }
    } finally {
      if (ocrRequestId.current[side] === requestId) {
        setOcrBusy((old) => ({ ...old, [side]: false }))
      }
    }
  }

  async function saveSettings(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      const response = await request(`${API}/settings/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pg_name: pgName, default_rate: rate }),
      })
      const updated = await response.json()
      setSettings(updated)
      setRate(updated.default_rate)
      setPgName(updated.pg_name)
      setMessage('Property and unit rate saved.')
    } catch (cause) { setError(cause.message) }
  }

  useEffect(() => {
    const previousResult = ocrResults.previous
    const currentResult = ocrResults.current
    const previousOcrReady = previousResult?.suggestion && previousResult.confidence >= 0.9 && previous === previousResult.suggestion
    const currentOcrReady = currentResult?.suggestion && currentResult.confidence >= 0.9 && current === currentResult.suggestion
    const previousReady = previousOcrReady || (readingCorrections.previous && previous !== '')
    const currentReady = currentOcrReady || (readingCorrections.current && current !== '')
    if (
      !previousReady
      || !currentReady
      || !rate
      || readingMismatch
      || (readingScaleMismatch && !(readingCorrections.previous && readingCorrections.current))
    ) return undefined

    const calculationKey = `${previous}:${current}:${rate}`
    if (autoCalculationKey.current === calculationKey) return undefined
    autoCalculationKey.current = calculationKey
    let active = true
    setCalculation(null)
    setCalculating(true)
    setError('')
    setMessage('')

    request(`${API}/calculate/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previous_reading: previous, current_reading: current, rate_per_unit: rate, readings_confirmed: true }),
    })
      .then((response) => response.json())
      .then((result) => { if (active) setCalculation(result) })
      .catch((cause) => { if (active) setError(`Could not calculate the bill: ${cause.message}. Check both meter photos.`) })
      .finally(() => { if (active) setCalculating(false) })

    return () => { active = false }
  }, [ocrResults, previous, current, rate, readingCorrections, readingMismatch, readingScaleMismatch])

  async function saveBill() {
    if (!previousFile || !currentFile) {
      setError('Upload both meter photos before saving this bill.')
      return
    }
    if (!readingsAreNumeric) {
      setError('Enter or confirm both meter readings before saving this bill.')
      return
    }
    if (readingMismatch) {
      setError('Current meter reading must be greater than or equal to the previous reading.')
      return
    }
    if (readingNeedsManualReview) {
      setError('Review or correct both meter readings before saving this bill.')
      return
    }
    if (!rate || Number(rate) <= 0) {
      setError('Enter a unit rate greater than zero before saving this bill.')
      return
    }
    if (!room.trim()) {
      setError('Enter a room number in Bill details before saving this bill.')
      return
    }
    if (!calculationMatchesInputs) {
      setError('Wait for a valid bill calculation before saving this bill.')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const body = new FormData()
      body.append('pg_name', pgName)
      body.append('room_number', room)
      body.append('tenant_name', tenant)
      body.append('billing_month', `${month}-01`)
      body.append('previous_reading', previous)
      body.append('current_reading', current)
      body.append('rate_per_unit', rate)
      body.append('readings_confirmed', 'true')
      if (previousFile) body.append('previous_image', previousFile.file)
      if (currentFile) body.append('current_image', currentFile.file)
      const response = await request(
        existingBillForSelection ? `${API}/bills/${existingBillForSelection.id}/` : `${API}/bills/`,
        { method: existingBillForSelection ? 'PUT' : 'POST', body },
      )
      const saved = await response.json()
      setCalculation(saved)
      setMessage(existingBillForSelection
        ? 'Bill updated. Your receipt is ready to download.'
        : 'Bill saved. Your receipt is ready to download.')
      try {
        await refreshHistory()
      } catch (cause) {
        setError(`Bill saved, but history could not be refreshed: ${cause.message}`)
      }
    } catch (cause) { setError(cause.message) }
    finally { setSaving(false) }
  }

  async function downloadReceipt(billId) {
    setError('')
    try {
      window.location.assign(`${API}/bills/${billId}/receipt/`)
    } catch (cause) { setError(cause.message) }
  }

  async function printReceipt() {
    if (!previousFile || !currentFile) {
      setError('Upload both meter photos before opening the receipt PDF.')
      return
    }
    if (!readingsAreNumeric) {
      setError('Enter or confirm both meter readings before opening the receipt PDF.')
      return
    }
    if (readingMismatch) {
      setError('Current meter reading must be greater than or equal to the previous reading.')
      return
    }
    if (readingNeedsManualReview) {
      setError('Review or correct both meter readings before opening the receipt PDF.')
      return
    }
    if (!rate || Number(rate) <= 0) {
      setError('Enter a unit rate greater than zero before opening the receipt PDF.')
      return
    }
    if (!room.trim()) {
      setError('Enter a room number in Bill details before opening the receipt PDF.')
      return
    }
    if (!calculationMatchesInputs) {
      setError('Wait for a valid bill calculation before opening the receipt PDF.')
      return
    }
    setError('')
    setMessage('')
    setOpeningPdf(true)
    try {
      if (calculation?.id) {
        window.location.assign(`${API}/bills/${calculation.id}/receipt/?inline=1`)
        return
      }

      const body = new FormData()
      body.append('pg_name', pgName)
      body.append('room_number', room)
      body.append('tenant_name', tenant)
      body.append('billing_month', `${month}-01`)
      body.append('previous_reading', previous)
      body.append('current_reading', current)
      body.append('rate_per_unit', rate)
      body.append('readings_confirmed', 'true')
      body.append('previous_image', previousFile.file)
      body.append('current_image', currentFile.file)

      const response = await fetch(`${API}/receipts/preview/`, { method: 'POST', body })
      if (!response.ok) {
        let detail = `Could not create PDF (${response.status})`
        try {
          const payload = await response.json()
          detail = typeof payload === 'object' ? Object.values(payload).flat().join(' ') : detail
        } catch {
          // Keep the status-based message when the server does not return JSON.
        }
        throw new Error(detail)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      window.location.assign(url)
    } catch (cause) {
      setError(cause.message)
      setOpeningPdf(false)
    }
  }

  async function deleteBill(billId) {
    if (!window.confirm('Delete this monthly bill? This cannot be undone.')) return
    setError('')
    try {
      await request(`${API}/bills/${billId}/`, { method: 'DELETE' })
      await refreshHistory()
      setMessage('Bill deleted.')
    } catch (cause) { setError(cause.message) }
  }

  const displayUnits = calculation?.units_consumed ?? '—'
  const displayTotal = calculation?.total_amount ?? '—'
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#dashboard"><span className="brand-mark"><Icon name="meter" size={23} /></span><span>meter<span className="brand-light">wise</span><small>PROPERTY PORTAL</small></span></a>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          <a className="nav-link active" href="#dashboard"><Icon name="grid" /><span>Overview</span></a>
          <a className="nav-link" href="#new-bill"><Icon name="bolt" /><span>New calculation</span></a>
          <a className="nav-link" href="#history"><Icon name="receipt" /><span>Bill history</span><span className="nav-count">{history.length}</span></a>
          <a className="nav-link" href="#property"><Icon name="settings" /><span>Property settings</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-badge"><Icon name="bolt" size={16} /></div><strong>Need a hand?</strong><p>Readings are always yours to review before a bill is saved.</p></div>
          <div className="user-chip"><div className="user-avatar">M</div><div><strong>Property manager</strong><span>Administrator</span></div><span className="user-menu">···</span></div>
        </div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar"><div className="breadcrumbs">Workspace <Icon name="chevron" size={14} /><strong>Overview</strong></div><div className="topbar-right"><span className="system-status"><i /> All systems operational</span><span className="today-date">{today.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><div className="top-avatar">M</div></div></header>
        <div className="page-wrap">
          <section className="welcome-row">
            <div><span className="eyebrow"><span className="eyebrow-line" /> ELECTRICITY MANAGEMENT</span><h1>Your energy, <span>in balance.</span></h1><p>Track meter readings and settle monthly bills with confidence.</p></div>
            <a className="primary-button header-action" href="#new-bill"><Icon name="bolt" size={17} /> New bill</a>
          </section>

          {(error || message) && <div className={`alert ${error ? 'alert-error' : 'alert-success'}`} role="status">{error || message}<button type="button" onClick={() => { setError(''); setMessage('') }} aria-label="Dismiss">×</button></div>}

          <section className="summary-grid" aria-label="Billing summary">
            <article className="summary-card"><div className="summary-top"><span className="summary-icon lavender"><Icon name="receipt" size={17} /></span><span className="summary-kicker">LATEST BILL</span><span className="summary-arrow"><Icon name="arrow" size={15} /></span></div><div className="summary-value">{history.length ? money(history[0].total_amount) : '—'}</div><div className="summary-foot">{history.length ? `${history[0].room_number} · ${history[0].billing_month_label || history[0].billing_month}` : 'No bills recorded yet'}</div></article>
            <article className="summary-card"><div className="summary-top"><span className="summary-icon mint"><Icon name="bolt" size={17} /></span><span className="summary-kicker">UNITS THIS MONTH</span><span className="summary-arrow"><Icon name="arrow" size={15} /></span></div><div className="summary-value">{history.length ? <>{history[0].units_consumed} <small>kWh</small></> : '—'}</div><div className="summary-foot">Based on the latest saved reading</div></article>
            <article className="summary-card"><div className="summary-top"><span className="summary-icon peach"><Icon name="grid" size={17} /></span><span className="summary-kicker">BILLS ON RECORD</span><span className="summary-arrow"><Icon name="arrow" size={15} /></span></div><div className="summary-value">{history.length.toString().padStart(2, '0')}</div><div className="summary-foot">Monthly billing history</div></article>
          </section>

          <div className="section-heading" id="new-bill"><div><span className="eyebrow"><span className="eyebrow-line" /> BILLING WORKSPACE</span><h2>Calculate a new bill</h2><p>Upload two meter photos. Readings and bill amount calculate automatically.</p></div><div className="secure-tag"><span /> Your data stays private</div></div>

          <div className="workspace-grid">
            <section className="panel readings-panel">
              <div className="panel-heading"><div><span className="panel-number">01</span><div><h3>Meter photos</h3><p>Add last month’s and this month’s photo. We’ll read them automatically.</p></div></div><span className="panel-required">* Required</span></div>
              <div className="upload-grid">
                        <ImageUpload label="Previous month" inputId="previous-image" file={previousFile} onChange={(file) => chooseFile('previous', file)} busy={ocrBusy.previous} result={ocrResults.previous} reading={previous} correctionRequired={Boolean(ocrResults.previous && (!previous || ocrResults.previous.confidence < 0.9 || readingNeedsManualReview))} onReadingCorrection={(value) => correctReading('previous', value)} />
                        <ImageUpload label="Current month" inputId="current-image" file={currentFile} onChange={(file) => chooseFile('current', file)} busy={ocrBusy.current} result={ocrResults.current} reading={current} correctionRequired={Boolean(ocrResults.current && (!current || ocrResults.current.confidence < 0.9 || readingNeedsManualReview))} onReadingCorrection={(value) => correctReading('current', value)} />
              </div>
              {readingMismatch && <div className="reading-warning" role="alert">
                Current reading ({Number(current).toLocaleString('en-IN')}) is less than previous reading ({Number(previous).toLocaleString('en-IN')}). Correct the reading in the photo card; units and amount will calculate once both readings are valid.
              </div>}
              {readingScaleMismatch && !(readingCorrections.previous && readingCorrections.current) && !readingMismatch && <div className="reading-warning" role="alert">
                These readings differ by at least 1,000×. OCR may have missed digits or selected another meter number. Check both photos, then focus and leave each reading field to confirm it, or correct any digits. Calculation resumes once both are reviewed.
              </div>}
              <div className="review-hint"><span className="hint-check"><Icon name="check" size={13} /></span> Readings are detected and calculated automatically. Check both photos before saving.</div>
            </section>

            <section className="panel details-panel" id="property">
              <div className="panel-heading"><div><span className="panel-number">02</span><div><h3>Bill details</h3><p>Set the billing period and property details.</p></div></div></div>
              <form className="details-form" onSubmit={saveSettings}>
                <label className="field"><span>Billing month</span><input type="month" value={month} onChange={(event) => { setMonth(event.target.value); setCalculation(null) }} required /></label>
                <div className="field-row"><label className="field"><span>Room number</span><input value={room} onChange={(event) => setRoom(event.target.value)} placeholder="e.g. 204" required /></label><label className="field"><span>Tenant <small>(optional)</small></span><input value={tenant} onChange={(event) => setTenant(event.target.value)} placeholder="Tenant name" /></label></div>
                <label className="field"><span>PG / property name</span><input value={pgName} onChange={(event) => setPgName(event.target.value)} placeholder="Property name" required /></label>
                <label className="field"><span>Rate per unit</span><div className="input-wrap rate-input"><span className="currency-prefix">₹</span><input inputMode="decimal" type="number" min="0.01" step="0.01" value={rate} onChange={(event) => { autoCalculationKey.current = ''; setRate(event.target.value); setCalculation(null) }} required /><span className="input-unit">/ kWh</span></div></label>
                <button className="text-button save-rate" type="submit"><Icon name="check" size={14} /> Save property &amp; rate</button>
                <div className="calculation-breakdown"><div><span>Units consumed</span><strong>{displayUnits === '—' ? '—' : `${displayUnits} kWh`}</strong></div><div><span>Rate per unit</span><strong>{rate ? `${money(rate)} / kWh` : '—'}</strong></div></div>
                <div className={`calculation-state ${calculation ? 'complete' : ''}`} role="status">
                  <span>{calculating ? <span className="spinner" /> : <Icon name={calculation ? 'check' : 'bolt'} size={17} />}</span>
                  <div><strong>{calculating ? 'Calculating your bill…' : calculation ? 'Bill calculated automatically' : 'Automatic bill calculation'}</strong><small>{calculation ? 'Review the meter photos and receipt, then save.' : 'Upload two clear meter photos to get started.'}</small></div>
                </div>
              </form>
            </section>
          </div>

          <section className="panel receipt-panel" aria-live="polite">
            <div className="receipt-head"><div className="receipt-title"><span className="receipt-icon"><Icon name="receipt" size={19} /></span><div><span className="eyebrow">BILL PREVIEW</span><h3>Your electricity receipt</h3></div></div><span className={`receipt-status ${calculation ? 'ready' : ''}`}><i />{calculation ? 'Calculated' : readingNeedsManualReview ? 'Review readings' : 'Awaiting readings'}</span></div>
            <div className="receipt-body">
              <div className="receipt-property"><span className="property-mark"><Icon name="bolt" size={19} /></span><div><strong>{pgName || settings.pg_name}</strong><span>{room ? `Room ${room}${tenant ? ` · ${tenant}` : ''}` : 'Room number pending'}</span></div></div>
              <div className="receipt-lines">
                <div><span>Billing period</span><strong>{monthLabel}</strong></div><div><span>Previous reading</span><strong>{previous ? `${previous} kWh` : '—'}</strong></div><div><span>Current reading</span><strong>{current ? `${current} kWh` : '—'}</strong></div><div><span>Units consumed</span><strong>{displayUnits === '—' ? '—' : `${displayUnits} kWh`}</strong></div><div><span>Rate per unit</span><strong>{rate ? `${money(rate)} / kWh` : '—'}</strong></div>
              </div>
              {(previousFile || currentFile) && <div className="receipt-meter-photos" aria-label="Meter photos">
                {previousFile && <figure className="receipt-meter-photo"><img src={previousFile.preview} alt="Previous month meter" /><figcaption><span>Previous meter</span><strong>{previous || '—'} kWh</strong></figcaption></figure>}
                {currentFile && <figure className="receipt-meter-photo"><img src={currentFile.preview} alt="Current month meter" /><figcaption><span>Current meter</span><strong>{current || '—'} kWh</strong></figcaption></figure>}
              </div>}
              <div className="receipt-total"><span>Total electricity amount</span><strong>{displayTotal === '—' ? '—' : money(displayTotal)}</strong></div>
              <div className="receipt-actions"><span><Icon name="clock" size={14} /> Bill date {today.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span><div><button className="secondary-button" type="button" onClick={printReceipt} disabled={!receiptActionsReady || openingPdf} title="Open the receipt PDF in this tab; use the PDF viewer to print"><Icon name="printer" size={15} /> {openingPdf ? 'Opening PDF…' : 'Open PDF to print'}</button><button className="primary-button" type="button" onClick={saveBill} disabled={!receiptActionsReady || saving}><Icon name="check" size={16} /> {saving ? 'Saving…' : existingBillForSelection ? 'Update bill' : 'Save bill'}</button>{receiptActionHint && <small className="receipt-action-hint" role="status">{receiptActionHint}</small>}</div></div>
            </div>
          </section>

          <section className="history-section" id="history">
            <div className="history-heading"><div><span className="eyebrow"><span className="eyebrow-line" /> YOUR RECORDS</span><h2>Monthly bill history</h2></div><span className="history-count">{history.length} {history.length === 1 ? 'bill' : 'bills'}</span></div>
            <div className="panel history-panel">
              <div className="history-table-head"><span>PROPERTY / ROOM</span><span>BILLING MONTH</span><span>UNITS</span><span>AMOUNT</span><span>ACTIONS</span></div>
              {loading ? <div className="empty-history">Loading your bills…</div> : history.length ? history.map((bill) => (
                <div className="history-row" key={bill.id}><div className="history-property"><span className="history-avatar"><Icon name="bolt" size={15} /></span><div><strong>{bill.pg_name}</strong><span>Room {bill.room_number}{bill.tenant_name ? ` · ${bill.tenant_name}` : ''}</span></div></div><div className="history-month">{bill.billing_month_label || bill.billing_month}</div><div className="history-units">{bill.units_consumed} <small>kWh</small></div><div className="history-amount">{money(bill.total_amount)}</div><div className="history-actions"><button type="button" title="Download receipt" onClick={() => downloadReceipt(bill.id)}><Icon name="download" size={16} /></button><button type="button" title="Delete bill" onClick={() => deleteBill(bill.id)}><Icon name="trash" size={15} /></button></div></div>
              )) : <div className="empty-history"><span className="empty-icon"><Icon name="receipt" size={20} /></span><strong>No bills just yet</strong><span>Your saved monthly calculations will show up here.</span></div>}
              <div className="history-footer"><span>Showing {history.length} {history.length === 1 ? 'record' : 'records'}</span><span>Securely stored in your property workspace</span></div>
            </div>
          </section>

          <footer className="page-footer"><span>© {today.getFullYear()} {pgName || settings.pg_name} · Electricity management</span><span>Accurate readings. Clear billing.</span></footer>
        </div>
      </main>
    </div>
  )
}

export default App
