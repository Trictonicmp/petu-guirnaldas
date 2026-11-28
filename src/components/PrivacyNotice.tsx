import { useState } from 'react'
import { Button, Link } from '@fluentui/react-components'
import { commonText } from '../config/collectionText'

const storageKey = 'petu-privacy-notice-v1'
const text = commonText.privacyNotice

export default function PrivacyNotice() {
  const [visible, setVisible] = useState(() => {
    try {
      return localStorage.getItem(storageKey) !== 'dismissed'
    } catch (error) {
      console.error('No se pudo leer el estado del aviso de privacidad.', error)
      return true
    }
  })

  const dismiss = () => {
    try {
      localStorage.setItem(storageKey, 'dismissed')
    } catch (error) {
      console.error('No se pudo recordar el cierre del aviso de privacidad.', error)
    }
    setVisible(false)
  }

  if (!visible) return null

  return (
    <section className="privacy-notice" aria-labelledby="privacy-notice-title">
      <div className="privacy-notice-heading">
        <h2 id="privacy-notice-title">{text.title}</h2>
        <p>{text.scrollHint}</p>
      </div>
      <div className="privacy-notice-content" tabIndex={0}>
        <p>{text.browser}</p>
        <p>{text.captcha} <Link href="https://www.hcaptcha.com/privacy" target="_blank" rel="noopener noreferrer">{text.captchaLink}</Link>.</p>
        <p>{text.order}</p>
        <p>{text.retention}</p>
      </div>
      <div className="privacy-notice-actions">
        <Button appearance="primary" onClick={dismiss}>{text.close}</Button>
      </div>
    </section>
  )
}
