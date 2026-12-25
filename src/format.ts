const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

export const formatPrice = (value: number): string => money.format(value)
export const formatPercent = (value: number): string => percent.format(value)
export const formatClock = (time: number): string => clock.format(time)
export const formatDay = (time: number): string =>
  `${weekday.format(time)} ${new Date(time).getDate()}`
