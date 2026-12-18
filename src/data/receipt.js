import { formatDate, formatMoney, orderCode, statusLabels } from './format.js'

export async function downloadReceipt(order) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  const edge = 22
  const right = 188
  let y = 28

  function line(text, x = edge, options = {}) {
    pdf.text(text, x, y, options)
  }

  function wrapped(text, width = right - edge) {
    const rows = pdf.splitTextToSize(text, width)
    line(rows)
    y += rows.length * 5 + 2
  }

  pdf.setTextColor(25, 62, 43)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(25)
  line('MWS COFFEE')
  y += 12
  pdf.setFontSize(15)
  line(`Nota pesanan ${orderCode(order.id)}`)
  y += 12

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(11)
  wrapped(`Waktu pemesanan  ${formatDate(order.createdAt)}`)
  wrapped(`Nama  ${order.customerName}`)
  wrapped(`Nomor HP  ${order.phone}`)
  wrapped(`Status  ${statusLabels[order.status]}`)
  y += 4

  pdf.setDrawColor(202, 209, 198)
  pdf.line(edge, y, right, y)
  y += 9
  for (const item of order.items) {
    const rows = pdf.splitTextToSize(`${item.quantity} x ${item.name}`, 116)
    line(rows)
    line(formatMoney(item.quantity * item.unitPrice).replace(/\u00a0/g, ' '), right, { align: 'right' })
    y += rows.length * 5 + 4
  }
  pdf.line(edge, y, right, y)
  y += 10
  pdf.setFont('helvetica', 'bold')
  line('Total transfer')
  line(formatMoney(order.total).replace(/\u00a0/g, ' '), right, { align: 'right' })
  y += 14
  pdf.setFont('helvetica', 'normal')
  wrapped('Tunjukkan nota ini atau sebutkan nomor HP yang tercantum saat mengambil pesanan di MWS Coffee.')

  pdf.save(`${orderCode(order.id)}.pdf`)
}
