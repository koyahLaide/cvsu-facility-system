// Builds a printable analytics report: exact-figure tables (for the numbers
// finance/admin actually need to cite) followed by a snapshot of each chart
// (for the visual context), as one downloadable PDF.
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { STATUS_META } from '@/lib/report-meta'
import type { AnalyticsStatistics } from '@/components/dashboard/analytics-charts'
import type { ReportStatus } from '@prisma/client'

interface ReportMeta {
  generatedBy: string
  generatedByRole: string
}

const MARGIN = 40

function getFinalY(doc: jsPDF, fallback: number): number {
  // jspdf-autotable writes its result onto the jsPDF instance itself as
  // `lastAutoTable` (carrying `finalY`). The previous lookup called
  // `getLastAutoTable()` on the document, but that helper only exists on the
  // plugin's internal DocHandler — so it always returned undefined and this
  // fell back to the hardcoded `startY + 100`. Every section heading was
  // then placed ~30pt above where the table above it actually ended, which
  // is why headings rendered on top of the previous table's last rows.
  const withAutoTable = doc as jsPDF & {
    getLastAutoTable?: () => { finalY?: number } | null
    lastAutoTable?: { finalY?: number } | false
  }
  const fromHelper = withAutoTable.getLastAutoTable?.()?.finalY
  // `lastAutoTable` is initialized to `false`, hence the truthiness check.
  const fromInstance = withAutoTable.lastAutoTable
    ? withAutoTable.lastAutoTable.finalY
    : undefined
  return fromHelper ?? fromInstance ?? fallback
}

function addHeader(doc: jsPDF, meta: ReportMeta): number {
  const now = new Date()
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(0)
  doc.text('CvSU Facility Services — Analytics Report', MARGIN, MARGIN)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(90)
  const generatedLine = `Generated ${now.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })} by ${meta.generatedBy} (${meta.generatedByRole})`
  doc.text(generatedLine, MARGIN, MARGIN + 18)
  doc.setTextColor(0)

  return MARGIN + 36
}

function addSummaryTable(doc: jsPDF, statistics: AnalyticsStatistics, startY: number): number {
  const byStatus = statistics.reportsByStatus ?? {}
  const resolved = (byStatus.RESOLVED ?? 0) + (byStatus.CLOSED ?? 0)
  const rejected = byStatus.REJECTED ?? 0
  const open = Math.max(0, (statistics.totalReports ?? 0) - resolved - rejected)

  autoTable(doc, {
    startY,
    head: [['Summary', 'Value']],
    body: [
      ['Total requests', String(statistics.totalReports ?? 0)],
      ['Resolved (incl. closed)', String(resolved)],
      ['Open / in progress', String(open)],
      ['Rejected', String(rejected)],
      ['Average resolution time', `${statistics.avgResolutionTime ?? 0} hours`]
    ],
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [0, 131, 0] },
    margin: { left: MARGIN, right: MARGIN }
  })
  return getFinalY(doc, startY + 100) + 20
}

function addStatusTable(doc: jsPDF, statistics: AnalyticsStatistics, startY: number): number {
  const byStatus = statistics.reportsByStatus ?? {}
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('Status breakdown', MARGIN, startY)

  autoTable(doc, {
    startY: startY + 8,
    head: [['Status', 'Count']],
    body: (Object.keys(STATUS_META) as ReportStatus[]).map((status) => [
      STATUS_META[status].label,
      String(byStatus[status] ?? 0)
    ]),
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [0, 131, 0] },
    margin: { left: MARGIN, right: MARGIN }
  })
  return getFinalY(doc, startY + 100) + 20
}

function addDepartmentTable(doc: jsPDF, statistics: AnalyticsStatistics, startY: number): number {
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('Requests by college', MARGIN, startY)

  const rows = [...(statistics.reportsByDepartment ?? [])].sort((a, b) => b.count - a.count)
  autoTable(doc, {
    startY: startY + 8,
    head: [['College', 'Count']],
    body: rows.map((r) => [r.department, String(r.count)]),
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [0, 131, 0] },
    margin: { left: MARGIN, right: MARGIN }
  })
  return getFinalY(doc, startY + 100) + 20
}

function addBiMonthlyTable(doc: jsPDF, statistics: AnalyticsStatistics, startY: number): number {
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('Bi-monthly summary (last 12 months)', MARGIN, startY)

  autoTable(doc, {
    startY: startY + 8,
    head: [['Period', 'Total requests', 'Resolved']],
    body: (statistics.biMonthlyVolume ?? []).map((b) => [b.period, String(b.count), String(b.resolved)]),
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [0, 131, 0] },
    margin: { left: MARGIN, right: MARGIN }
  })
  return getFinalY(doc, startY + 100) + 20
}

async function addChartSnapshots(doc: jsPDF, chartsContainer: HTMLElement) {
  const html2canvas = (await import('html2canvas-pro')).default
  const cards = Array.from(chartsContainer.querySelectorAll<HTMLElement>('[data-pdf-chart]'))
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const usableWidth = pageWidth - MARGIN * 2
  const usableHeight = pageHeight - MARGIN * 2

  for (const card of cards) {
    const canvas = await html2canvas(card, { backgroundColor: '#ffffff', scale: 2 })
    const imgData = canvas.toDataURL('image/png')
    const imgWidth = usableWidth
    const imgHeight = (canvas.height * imgWidth) / canvas.width

    doc.addPage()
    if (imgHeight <= usableHeight) {
      doc.addImage(imgData, 'PNG', MARGIN, MARGIN, imgWidth, imgHeight)
    } else {
      // Chart taller than one page (shouldn't normally happen at fixed chart
      // heights, but keep this safe for unexpectedly tall content).
      const scaledHeight = usableHeight
      const scaledWidth = (canvas.width * scaledHeight) / canvas.height
      doc.addImage(imgData, 'PNG', MARGIN, MARGIN, scaledWidth, scaledHeight)
    }
  }
}

export async function downloadAnalyticsPdf(
  chartsContainer: HTMLElement,
  statistics: AnalyticsStatistics,
  meta: ReportMeta
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })

  let y = addHeader(doc, meta)
  y = addSummaryTable(doc, statistics, y)
  y = addStatusTable(doc, statistics, y)
  y = addDepartmentTable(doc, statistics, y)
  addBiMonthlyTable(doc, statistics, y)

  await addChartSnapshots(doc, chartsContainer)

  const filename = `CvSU-Facility-Analytics-${new Date().toISOString().slice(0, 10)}.pdf`
  doc.save(filename)
}
