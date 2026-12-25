import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">
      {children}
    </svg>
  )
}

/** A price that crosses a line. */
export const Logo = () => (
  <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
    <path className="logoLand" d="M0 0h32v15H0z" />
    <path className="logoWater" d="M0 15h32v17H0z" />
    <path className="logoLine" d="M0 15h32" />
    <path className="logoPrice" d="M3 25l6-5 5 4 6-15 4 4 5-7" />
  </svg>
)

export const Up = () => (
  <Icon>
    <path d="M10 16V4M5 9l5-5 5 5" />
  </Icon>
)
export const Down = () => (
  <Icon>
    <path d="M10 4v12M5 11l5 5 5-5" />
  </Icon>
)
export const Close = () => (
  <Icon>
    <path d="M5 5l10 10M15 5L5 15" />
  </Icon>
)
export const Bell = () => (
  <Icon>
    <path d="M4 14h12l-1.5-2.5V8.5a4.5 4.5 0 0 0-9 0v3zM8.3 16.7a2 2 0 0 0 3.4 0" />
  </Icon>
)
export const Contrast = () => (
  <Icon>
    <circle cx="10" cy="10" r="6.5" />
    <path className="iconFill" d="M10 3.5a6.5 6.5 0 0 1 0 13z" />
  </Icon>
)
