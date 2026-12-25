import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="notFound">
      <h1>There is nothing at this address</h1>
      <p>
        <Link href="/">Go to your prices</Link>
      </p>
    </main>
  )
}
