'use client'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="notFound">
      <h1>StockPulse stopped working</h1>
      <p>Your list and your lines are safe in this browser.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </main>
  )
}
