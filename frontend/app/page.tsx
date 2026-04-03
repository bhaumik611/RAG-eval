'use client'
import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, FileText, Zap, AlertCircle } from 'lucide-react'

const API = 'http://localhost:8000'

export default function Home() {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'evaluating' | 'error'>('idle')
  const [log, setLog] = useState<string[]>([])
  const [error, setError] = useState('')

  const addLog = (msg: string) => setLog(prev => [...prev, `> ${msg}`])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f?.type === 'application/pdf') setFile(f)
  }, [])

  const handleRun = async () => {
    if (!file) return
    setStatus('uploading')
    setLog([])
    setError('')

    try {
      // Step 1 — Upload
      addLog(`Uploading ${file.name}...`)
      const form = new FormData()
      form.append('file', file)

      const uploadRes = await fetch(`${API}/upload`, { method: 'POST', body: form })
      if (!uploadRes.ok) throw new Error('Upload failed')
      const { corpus_id, chunks } = await uploadRes.json()
      addLog(`Ingested ${chunks} chunks ✓`)
      addLog(`Corpus ID: ${corpus_id}`)

      // Step 2 — Run eval
      setStatus('evaluating')
      addLog('Generating eval questions...')
      const evalRes = await fetch(`${API}/run-eval?corpus_id=${corpus_id}`, { method: 'POST' })
      if (!evalRes.ok) throw new Error('Eval trigger failed')
      const { job_id } = await evalRes.json()
      addLog(`Job started: ${job_id}`)

      // Step 3 — Poll for results
      addLog('Running 4 strategies × 15 questions...')
      let attempts = 0
      const maxAttempts = 120 // 4 min timeout

      const poll = async (): Promise<void> => {
        if (attempts++ > maxAttempts) throw new Error('Evaluation timed out')
        const res = await fetch(`${API}/results/${job_id}`)
        const data = await res.json()

        if (data.status === 'running') {
          addLog(`Still running... (${attempts * 3}s elapsed)`)
          await new Promise(r => setTimeout(r, 3000))
          return poll()
        }

        if (data.status === 'failed') throw new Error(data.error || 'Evaluation failed')

        if (data.status === 'complete') {
          addLog('Evaluation complete ✓')

          // Allow navigation even with empty results - the results page will handle it
          if (data.result && data.result.leaderboard && data.result.leaderboard.length > 0) {
            addLog(`Winner: ${data.result.leaderboard[0].strategy} (${data.result.leaderboard[0].overall})`)
          } else {
            addLog('No strategies evaluated (document may be too short or contain no evaluable content)')
          }

          // Store result and navigate
          sessionStorage.setItem('eval_result', JSON.stringify(data.result))
          router.push(`/results/${job_id}`)
        }
      }

      await poll()
    } catch (err: any) {
      setStatus('error')
      setError(err.message)
      addLog(`ERROR: ${err.message}`)
    }
  }

  const isRunning = status === 'uploading' || status === 'evaluating'

  return (
    <main style={{ background: 'var(--bg)', minHeight: '100vh', padding: '2rem' }}>

      {/* Header */}
      <div className="fade-up" style={{ marginBottom: '3rem', borderBottom: '1px solid var(--border)', paddingBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }} />
          <span style={{ color: 'var(--muted)', fontSize: '0.75rem', letterSpacing: '0.15em' }}>RAG EVAL FRAMEWORK v1.0</span>
        </div>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
          Benchmark Your
          <span style={{ color: 'var(--accent)', display: 'block' }}>RAG Pipeline.</span>
        </h1>
        <p style={{ color: 'var(--muted)', marginTop: '0.75rem', fontSize: '0.85rem', maxWidth: 480 }}>
          Upload any PDF. Auto-evaluates 4 retrieval strategies and ranks them by faithfulness, relevance, and correctness.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', maxWidth: 900 }}>

        {/* Upload box */}
        <div className="fade-up-1">
          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--muted)', letterSpacing: '0.12em', marginBottom: '0.75rem' }}>
            01 — UPLOAD DOCUMENT
          </label>
          <div
            onDrop={handleDrop}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onClick={() => document.getElementById('file-input')?.click()}
            style={{
              border: `1px dashed ${dragging ? 'var(--accent)' : file ? 'var(--accent2)' : 'var(--border)'}`,
              borderRadius: 8,
              padding: '2.5rem 1.5rem',
              textAlign: 'center',
              cursor: 'pointer',
              background: dragging ? 'rgba(0,255,136,0.03)' : 'var(--surface)',
              transition: 'all 0.2s',
            }}
          >
            {file ? (
              <>
                <FileText size={28} style={{ color: 'var(--accent2)', margin: '0 auto 0.75rem' }} />
                <div style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{file.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: 4 }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </div>
              </>
            ) : (
              <>
                <Upload size={28} style={{ color: 'var(--muted)', margin: '0 auto 0.75rem' }} />
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Drop PDF here or click to browse</div>
              </>
            )}
          </div>
          <input id="file-input" type="file" accept=".pdf" style={{ display: 'none' }}
            onChange={e => e.target.files?.[0] && setFile(e.target.files[0])} />

          {/* Run button */}
          <button
            onClick={handleRun}
            disabled={!file || isRunning}
            style={{
              marginTop: '1rem',
              width: '100%',
              padding: '0.85rem',
              background: !file || isRunning ? 'var(--surface2)' : 'var(--accent)',
              color: !file || isRunning ? 'var(--muted)' : '#000',
              border: 'none',
              borderRadius: 6,
              fontSize: '0.8rem',
              fontFamily: 'JetBrains Mono, monospace',
              fontWeight: 600,
              letterSpacing: '0.1em',
              cursor: !file || isRunning ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <Zap size={14} />
            {isRunning ? 'RUNNING EVALUATION...' : 'RUN EVALUATION'}
          </button>

          {/* Strategy list */}
          <div style={{ marginTop: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--muted)', letterSpacing: '0.12em', marginBottom: '0.75rem' }}>
              02 — STRATEGIES
            </label>
            {['Naive RAG', 'HyDE', 'Re-ranking', 'Multi-query'].map((s, i) => (
              <div key={s} style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.6rem 0', borderBottom: '1px solid var(--border)',
                fontSize: '0.8rem'
              }}>
                <span style={{ color: 'var(--muted)', fontSize: '0.65rem' }}>0{i + 1}</span>
                <span>{s}</span>
                <span style={{
                  marginLeft: 'auto', fontSize: '0.65rem', padding: '2px 8px',
                  border: '1px solid var(--border)', borderRadius: 20,
                  color: isRunning ? 'var(--accent)' : 'var(--muted)'
                }}>
                  {isRunning ? 'running' : 'ready'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Terminal log */}
        <div className="fade-up-2">
          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--muted)', letterSpacing: '0.12em', marginBottom: '0.75rem' }}>
            03 — LIVE LOG
          </label>
          <div style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '1rem',
            height: 380,
            overflowY: 'auto',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '0.75rem',
          }}>
            {log.length === 0 ? (
              <span style={{ color: 'var(--muted)' }}>_ waiting for input</span>
            ) : (
              log.map((line, i) => (
                <div key={i} style={{
                  color: line.includes('ERROR') ? '#f87171' : line.includes('✓') || line.includes('Winner') ? 'var(--accent)' : 'var(--muted)',
                  marginBottom: '0.4rem',
                  lineHeight: 1.6
                }}>
                  {line}
                </div>
              ))
            )}
            {isRunning && (
              <span style={{ color: 'var(--accent)' }}>
                {['|', '/', '-', '\\'][Date.now() % 4]}
              </span>
            )}
          </div>

          {error && (
            <div style={{
              marginTop: '0.75rem', padding: '0.75rem',
              background: 'rgba(248,113,113,0.08)',
              border: '1px solid rgba(248,113,113,0.2)',
              borderRadius: 6, fontSize: '0.75rem', color: '#f87171',
              display: 'flex', gap: '0.5rem', alignItems: 'flex-start'
            }}>
              <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
              {error}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}