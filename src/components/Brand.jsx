import { Link } from 'react-router-dom'

export default function Brand({ light = false }) {
  return (
    <Link className={light ? 'brand brand-light' : 'brand'} to="/" aria-label="MWS Coffee, beranda">
      <img src="/images/mws-mark.svg" alt="" width="34" height="44" />
      <span className="brand-type">
        <strong>MWS COFFEE</strong>
        <small>More than coffee. It’s a calling.</small>
      </span>
    </Link>
  )
}
