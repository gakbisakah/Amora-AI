export default function Logo({ light }) {
  return (
    <span className={`logo ${light ? 'light' : ''}`}>
      <span className="logo-mark" aria-hidden="true">A</span>
      <span className="logo-text">Amora AI</span>
    </span>
  )
}
