'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trophy, ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react'

const MEDALS = ['🥇', '🥈', '🥉', '4️⃣']
const STRATEGY_LABELS: Record<string, string> = {
  naive_rag: 'Naive RAG',
  hyde: 'HyDE',
  reranking: 'Re-ranking',
  multi_query: 'Multi-query',
}

function ScoreBar({ value }: { value: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
      <div style={{ flex: 1, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${value * 100}%`,
          background: value > 0.85 ? 'var(--accent)' : value > 0.7 ? 'var(--accent2)' : 'var(--warn)',
          borderRadius: 2, transition: 'width 0.8s ease'
        }} />
      </div>
      <span style={{ fontSize: '0.75rem', minWidth: 36, color: 'var(--text)' }}>
        {(value * 100).toFixed(1)}%
      </span>
    </div>
  )
}

export default function Results() {
  const router = useRouter()
  const [result, setResult] = useState<any>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    // Small delay to ensure component is fully mounted
    const timer = setTimeout(() => {
      const raw = sessionStorage.getItem('eval_result')
      if (!raw) {
        router.push('/')
        return
      }

      try {
        const parsedResult = JSON.parse(raw)
        // Check if we have meaningful results
        if (!parsedResult || !parsedResult.leaderboard || parsedResult.leaderboard.length === 0) {
          router.push('/')
          return
        }
        setResult(parsedResult)
      } catch (e) {
        console.error('Failed to parse eval result:', e)
        router.push('/')
      }
    }, 100)

    return () => clearTimeout(timer)
  }, [router])

  if (!result) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>
      Loading...
    </div>
  )

  return (
    <main style={{ background: 'var(--bg)', minHeight: '100vh', padding: '2rem', fontFamily: 'JetBrains Mono, monospace' }}>

      {/* Header */}
      <div className="fade-up" style={{ marginBottom: '2.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '1.5rem' }}>
        <button onClick={() => router.push('/')} style={{
          background: 'none', border: '1px solid var(--border)', color: 'var(--muted)',
          borderRadius: 6, padding: '0.4rem 0.8rem', fontSize: '0.75rem',
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem',
          marginBottom: '1.25rem', fontFamily: 'JetBrains Mono, monospace'
        }}>
          <ArrowLeft size={12} /> back
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
          <Trophy size={16} style={{ color: 'var(--accent)' }} />
          <span style={{ color: 'var(--muted)', fontSize: '0.7rem', letterSpacing: '0.15em' }}>EVALUATION COMPLETE</span>
        </div>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 'clamp(1.6rem, 3vw, 2.4rem)', fontWeight: 800 }}>
          Results
          <span style={{ color: 'var(--accent)' }}> Leaderboard</span>
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.4rem' }}>
          {result.total_questions} questions · 4 strategies · LLM-as-judge scoring
        </p>
      </div>

      {/* Leaderboard cards */}
      <div className="fade-up-1" style={{ display: 'grid', gap: '0.75rem', maxWidth: 800, marginBottom: '2.5rem' }}>
        {result.leaderboard.map((row: any, i: number) => (
          <div key={row.strategy}>
            <div
              onClick={() => setExpanded(expanded === row.strategy ? null : row.strategy)}
              style={{
                background: i === 0 ? 'rgba(0,255,136,0.04)' : 'var(--surface)',
                border: `1px solid ${i === 0 ? 'rgba(0,255,136,0.2)' : 'var(--border)'}`,
                borderRadius: 8, padding: '1.25rem 1.5rem',
                cursor: 'pointer', transition: 'border-color 0.2s'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <span style={{ fontSize: '1.2rem' }}>{MEDALS[i]}</span>
                <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '1rem' }}>
                  {STRATEGY_LABELS[row.strategy] || row.strategy}
                </span>
                <span style={{
                  marginLeft: 'auto', fontFamily: 'Syne, sans-serif', fontWeight: 800,
                  fontSize: '1.4rem', color: i === 0 ? 'var(--accent)' : 'var(--text)'
                }}>
                  {(row.overall * 100).toFixed(1)}%
                </span>
                {expanded === row.strategy ? <ChevronUp size={14} style={{ color: 'var(--muted)' }} /> : <ChevronDown size={14} style={{ color: 'var(--muted)' }} />}
              </div>

              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {['faithfulness', 'relevance', 'correctness'].map(metric => (
                  <div key={metric} style={{ display: 'grid', gridTemplateColumns: '90px 1fr', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--muted)', letterSpacing: '0.08em' }}>
                      {metric.toUpperCase()}
                    </span>
                    <ScoreBar value={row[metric]} />
                  </div>
                ))}
              </div>
            </div>

            {/* Expandable Q&A breakdown */}
            {expanded === row.strategy && (
              <div style={{
                background: 'var(--surface2)', border: '1px solid var(--border)',
                borderTop: 'none', borderRadius: '0 0 8px 8px', padding: '1rem 1.5rem'
              }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--muted)', letterSpacing: '0.1em', marginBottom: '0.75rem' }}>
                  PER-QUESTION BREAKDOWN
                </div>
                {result.details[row.strategy]?.map((q: any, qi: number) => (
                  <div key={qi} style={{
                    borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem',
                    marginBottom: '0.75rem', fontSize: '0.75rem'
                  }}>
                    <div style={{ color: 'var(--text)', marginBottom: '0.3rem', lineHeight: 1.5 }}>
                      <span style={{ color: 'var(--muted)' }}>Q{qi + 1}: </span>{q.question}
                    </div>
                    <div style={{ color: 'var(--muted)', marginBottom: '0.3rem' }}>
                      <span style={{ color: 'var(--accent2)' }}>Answer: </span>{q.answer}
                    </div>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                      {Object.entries(q.scores).map(([k, v]: any) => k !== 'overall' && (
                        <span key={k} style={{ color: v > 0.8 ? 'var(--accent)' : 'var(--warn)', fontSize: '0.7rem' }}>
                          {k}: {(v * 100).toFixed(0)}%
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Winner summary */}
      {result.leaderboard && result.leaderboard.length > 0 && (
        <div className="fade-up-2" style={{
          maxWidth: 800, padding: '1.25rem 1.5rem',
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8,
          fontSize: '0.8rem', color: 'var(--muted)', lineHeight: 1.7
        }}>
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
            {STRATEGY_LABELS[result.leaderboard[0].strategy]}
          </span>{' '}
          outperformed all other strategies with an overall score of{' '}
          <span style={{ color: 'var(--text)' }}>
            {(result.leaderboard[0].overall * 100).toFixed(1)}%
          </span>
          {result.leaderboard.length > 1 && (
            <> — beating Naive RAG by{' '}
            <span style={{ color: 'var(--accent)' }}>
              {((result.leaderboard[0].overall - result.leaderboard[result.leaderboard.length - 1].overall) * 100).toFixed(1)}%
            </span>.</>
          )}
        </div>
      )}

      {/* Show message when no results */}
      {(!result.leaderboard || result.leaderboard.length === 0) && (
        <div className="fade-up-2" style={{
          maxWidth: 800, padding: '1.25rem 1.5rem',
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8,
          fontSize: '0.8rem', color: 'var(--muted)', lineHeight: 1.7, textAlign: 'center'
        }}>
          No evaluation results available. The document may be too short or contain no evaluable content.
        </div>
      )}
    </main>
  )
}