export type Company = { symbol: string; name: string }

export type Quote = {
  price: number
  /** What `price` is compared with to say how much it moved. */
  reference: number
  /** When the price was set, in milliseconds. */
  time: number
}

export type Point = { time: number; price: number }

export const RANGES = { hour: 3_600_000, day: 86_400_000, week: 604_800_000 } as const
export type Range = keyof typeof RANGES

export const SYMBOL = /^[A-Z][A-Z0-9.-]{0,9}$/
