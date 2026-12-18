import { statusLabels } from '../data/format.js'

export default function Status({ value }) {
  return <span className={`status-pill status-${value}`}>{statusLabels[value]}</span>
}
