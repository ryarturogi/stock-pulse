import { useEffect, useId, useState } from 'react'
import type { Company } from '@/market/types'

type Props = {
  search: (text: string, signal: AbortSignal) => Promise<Company[]>
  watched: string[]
  onAdd: (company: Company) => void
}

type Found = { for: string; companies: Company[]; problem?: string }

export function AddCompany({ search, watched, onAdd }: Props) {
  const id = useId()
  const [text, setText] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  const query = text.trim()

  useEffect(() => {
    if (query === '') return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        setFound({ for: query, companies: await search(query, controller.signal) })
      } catch (error) {
        if (controller.signal.aborted) return
        setFound({ for: query, companies: [], problem: (error as Error).message })
      }
    }, 200)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [query, search])

  const result = found?.for === query ? found : null
  const companies = result?.companies.filter(({ symbol }) => !watched.includes(symbol)) ?? []
  const status = result
    ? (result.problem ??
      (companies.length > 0
        ? `${companies.length} ${companies.length === 1 ? 'company' : 'companies'}`
        : `No other company matches “${query}”`))
    : 'Searching'

  return (
    <search className="add">
      <label htmlFor={id}>Watch another company</label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        maxLength={40}
        placeholder="Name or symbol"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && setText('')}
      />
      {query !== '' && (
        <>
          <p className="addStatus" role="status">
            {status}
          </p>
          <ul className="results">
            {companies.map((company) => (
              <li key={company.symbol}>
                <button
                  type="button"
                  onClick={() => {
                    onAdd(company)
                    setText('')
                  }}
                >
                  {company.name} <span className="symbol">{company.symbol}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </search>
  )
}
