import { useId } from 'react'

export default function Logo({ light = false, size = 36, showWord = true, collapsed = false }) {
  const gradId = useId()
  const visibleWord = showWord && !collapsed

  return (
    <span className={`amora-logo ${light ? 'on-dark' : ''}`} style={{ '--sz': `${size}px` }}>
      <svg className="amora-mark" viewBox="0 0 32 32" role="img" aria-label="Logo Amora AI">
        <defs>
          <linearGradient id={gradId} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#2DD4BF" />
            <stop offset="1" stopColor="#0F766E" />
          </linearGradient>
        </defs>
        <path
          className="m-shield"
          d="M16 2 28 6.5V15c0 7-5 12.500-12 15C9 27.500 4 22 4 15V6.500Z"
          fill={`url(#${gradId})`}
        />
        <path
          className="m-a"
          d="M10.500 23 16 9.500 21.500 23"
          fill="none"
          stroke="#fff"
          strokeWidth="2.400"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="m-check"
          d="M13.600 18.600l1.900 1.900 3.300-3.600"
          fill="none"
          stroke="#0B3B36"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {visibleWord && (
        <span className="amora-word">
          Amora<em>AI</em>
        </span>
      )}
    </span>
  )
}
