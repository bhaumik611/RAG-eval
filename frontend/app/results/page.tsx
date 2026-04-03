'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export default function ResultsFallback() {
  const router = useRouter()

  useEffect(() => {
    const result = sessionStorage.getItem('eval_result')
    if (result) {
      // If jobId is unavailable, show past result in same view
      router.push('/')
    } else {
      // If no result present, send user back to home
      router.push('/')
    }
  }, [router])

  return (
    <main style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <div style={{ textAlign: 'center', color: 'var(--muted)' }}>
        <h2>RAG Eval</h2>
        <p>Use the homepage to run evaluation, then view results.</p>
      </div>
    </main>
  )
}
