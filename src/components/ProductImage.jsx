import { useEffect, useRef, useState } from 'react'
import { productPhoto } from '../data/catalog.js'
import { fetchProductPhoto } from '../data/store.js'
import { useBlobUrl } from '../data/useBlobUrl.js'

export default function ProductImage({ product, alt = product.name, loading = 'lazy', ...props }) {
  const [reference, revision] = product.image.startsWith('upload:') ? product.image.split(':').slice(1) : []
  const ref = useRef(null)
  const [load, setLoad] = useState(null)
  const [near, setNear] = useState(loading !== 'lazy')
  const token = reference ? product.image : null
  const url = useBlobUrl(token && load?.token === token ? load.blob : null)

  useEffect(() => {
    if (!token || near || !ref.current) return undefined
    if (!('IntersectionObserver' in window)) {
      setNear(true)
      return undefined
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true)
        observer.disconnect()
      }
    }, { rootMargin: '200px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [token, near])

  useEffect(() => {
    if (!token || !near) return undefined
    let active = true
    fetchProductPhoto(reference, revision)
      .then((blob) => { if (active) setLoad({ token, blob }) })
      .catch(() => { if (active) setLoad({ token, blob: null }) })
    return () => { active = false }
  }, [near, token, reference, revision])

  if (token && !url && (load?.token !== token || load.blob)) {
    return <span ref={ref} className="photo-placeholder" aria-hidden="true" />
  }
  return (
    <img {...props} src={url || productPhoto(product)} alt={alt} loading={loading} onError={(event) => {
      if (!event.currentTarget.src.endsWith('/coffee-hero.webp')) event.currentTarget.src = '/images/coffee-hero.webp'
    }} />
  )
}
