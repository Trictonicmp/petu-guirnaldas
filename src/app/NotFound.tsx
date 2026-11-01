import { Link } from '@tanstack/react-router'
import { Body1, Title2 } from '@fluentui/react-components'

export default function NotFound() {
  return (
    <main style={{ padding: 32, textAlign: 'center' }}>
      <Title2 as="h1">No encontramos esta colección</Title2>
      <Body1 as="p">Puede que el enlace esté incompleto o que la colección ya no esté disponible.</Body1>
      <Link to="/">Ir a la colección actual</Link>
    </main>
  )
}
