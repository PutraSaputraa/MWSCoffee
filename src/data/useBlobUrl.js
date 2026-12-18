import { useEffect, useState } from 'react'

export function useBlobUrl(blob) {
  const [resource, setResource] = useState(null)
  useEffect(() => {
    if (!blob) return undefined
    const url = URL.createObjectURL(blob)
    setResource({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])

  return resource?.blob === blob ? resource?.url : undefined
}
