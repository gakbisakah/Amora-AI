import { ShieldCheck } from 'lucide-react'

export default function Logo({ light = false, collapsed = false }) {
  return (
    <span className={`logo ${light ? 'light' : ''} ${collapsed ? 'collapsed' : ''}`}>
      <span className="logo-mark" aria-hidden="true">
        <ShieldCheck size={18} strokeWidth={2.2} />
      </span>
      {!collapsed && (
        <span className="logo-wordmark">
          <span className="logo-text">Amora</span>
          <span className="logo-ai">AI</span>
        </span>
      )}
    </span>
  )
}
