export class TooManyCalls extends Error {}

/**
 * Remembers answers for a while, shares a call that is already on its way and
 * refuses new ones over the limit. All of it lasts as long as the server
 * instance does.
 */
export function createCache({ callsPerMinute }: { callsPerMinute: number }) {
  const answers = new Map<string, { until: number; answer: Promise<unknown> }>()
  let recent: number[] = []

  return {
    get<T>(key: string, milliseconds: number, load: () => Promise<T>): Promise<T> {
      const now = Date.now()
      const known = answers.get(key)
      if (known && known.until > now) return known.answer as Promise<T>

      recent = recent.filter((time) => time > now - 60_000)
      if (recent.length >= callsPerMinute) return Promise.reject(new TooManyCalls())
      recent.push(now)

      for (const [name, { until }] of answers) if (until <= now) answers.delete(name)
      const answer = load()
      answers.set(key, { until: now + milliseconds, answer })
      // A failure is not worth remembering.
      answer.catch(() => answers.delete(key))
      return answer
    },
  }
}
