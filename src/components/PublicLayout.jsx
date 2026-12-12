import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useI18n } from '../lib/i18n.jsx'

export default function PublicLayout({ children }) {
  const { t } = useI18n()

  return (
    <div className="public-shell">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>

      <main id="main-content" className="public-main" tabIndex={-1}>
        <div className="content-container">
          <div style={{ marginBottom: '1rem' }}>
            <Link to="/" className="btn-secondary sm">
              <ArrowLeft size={15} aria-hidden="true" />
              Kembali ke Beranda
            </Link>
          </div>
          {children}
          <footer className="app-legal-footer">{t('legalFooter')}</footer>
        </div>
      </main>
    </div>
  )
}
