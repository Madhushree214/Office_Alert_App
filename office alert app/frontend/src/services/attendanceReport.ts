import { jsPDF } from 'jspdf';

export interface MonthlyAttendanceReport {
  employeeName: string;
  employeeId: string;
  monthLabel: string;
  generatedAt: string;
  attendanceRatio: number;
  workdays: number;
  presentDays: number;
  absentDays: number;
  sickLeaveDays: number;
  casualLeaveDays: number;
  holidays: Array<{ date: string; name: string }>;
  dailyRecords: Array<{
    date: string;
    day: string;
    status: string;
    details: string;
  }>;
  leaveRequests: Array<{
    leaveType: string;
    status: string;
    startDate: string;
    endDate: string;
    halfDay: boolean;
  }>;
}

const PAGE_MARGIN = 14;
const FOOTER_SPACE = 12;

function printableText(value: string): string {
  return value
    .replace(/½/g, ' half')
    .replace(/—/g, 'No record')
    .replace(/[^\x20-\x7E]/g, ' ');
}

export function downloadMonthlyAttendancePdf(
  report: MonthlyAttendanceReport
): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const filename = `attendance-${report.employeeId}-${report.monthLabel
    .replace(/\s+/g, '-')
    .toLowerCase()}.pdf`;
  let y = 52;

  pdf.setProperties({
    title: `Monthly Attendance Report - ${report.employeeName} - ${report.monthLabel}`,
    subject: 'Monthly employee attendance and leave report',
    author: 'Office Alert',
  });

  const addPageHeader = (continued: boolean) => {
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageWidth, continued ? 18 : 42, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(continued ? 10 : 18);
    pdf.text(
      continued
        ? `Attendance Report - ${report.employeeName} (continued)`
        : 'Employee Attendance Report',
      PAGE_MARGIN,
      continued ? 12 : 19
    );
    if (!continued) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.text(report.monthLabel, PAGE_MARGIN, 28);
      pdf.setFontSize(9);
      pdf.text(
        `${report.employeeName}  |  Employee ID: ${report.employeeId}`,
        PAGE_MARGIN,
        35
      );
    }
    pdf.setTextColor(30, 41, 59);
  };

  const ensureSpace = (height: number) => {
    if (y + height > pageHeight - PAGE_MARGIN - FOOTER_SPACE) {
      pdf.addPage();
      addPageHeader(true);
      y = 26;
    }
  };

  const addSectionTitle = (title: string) => {
    ensureSpace(12);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text(title, PAGE_MARGIN, y);
    pdf.setDrawColor(203, 213, 225);
    pdf.line(PAGE_MARGIN, y + 2, pageWidth - PAGE_MARGIN, y + 2);
    y += 8;
  };

  addPageHeader(false);

  const stats = [
    { label: 'PRESENT DAYS', value: report.presentDays.toFixed(1), color: [220, 252, 231] as const },
    { label: 'ABSENT DAYS', value: report.absentDays.toFixed(1), color: [255, 228, 230] as const },
    { label: 'ATTENDANCE RATIO', value: `${report.attendanceRatio.toFixed(1)}%`, color: [224, 242, 254] as const },
    { label: 'SICK LEAVE', value: report.sickLeaveDays.toFixed(1), color: [224, 242, 254] as const },
    { label: 'CASUAL LEAVE', value: report.casualLeaveDays.toFixed(1), color: [237, 233, 254] as const },
    { label: 'HOLIDAYS', value: String(report.holidays.length), color: [254, 243, 199] as const },
  ];
  const cardGap = 3;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  const cardHeight = 19;
  stats.forEach((stat, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = PAGE_MARGIN + column * (cardWidth + cardGap);
    const cardY = 47 + row * (cardHeight + 3);
    pdf.setFillColor(stat.color[0], stat.color[1], stat.color[2]);
    pdf.roundedRect(x, cardY, cardWidth, cardHeight, 2, 2, 'F');
    pdf.setTextColor(71, 85, 105);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.text(stat.label, x + 3, cardY + 6);
    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(12);
    pdf.text(stat.value, x + 3, cardY + 14);
  });

  y = 93;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Scheduled workdays: ${report.workdays}`, PAGE_MARGIN, y);
  pdf.text(`Generated: ${report.generatedAt}`, pageWidth - PAGE_MARGIN, y, {
    align: 'right',
  });
  y += 8;

  addSectionTitle('Daily Attendance');
  const columns = [
    { label: 'DATE', width: 31 },
    { label: 'DAY', width: 24 },
    { label: 'STATUS', width: 31 },
    { label: 'DETAILS', width: contentWidth - 86 },
  ];
  const rowHeight = 6.5;
  const drawTableHeader = () => {
    ensureSpace(rowHeight);
    pdf.setFillColor(30, 64, 175);
    pdf.rect(PAGE_MARGIN, y - 4, contentWidth, rowHeight, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.setTextColor(255, 255, 255);
    let x = PAGE_MARGIN + 2;
    columns.forEach((column) => {
      pdf.text(column.label, x, y);
      x += column.width;
    });
    y += rowHeight;
  };
  drawTableHeader();

  report.dailyRecords.forEach((record, index) => {
    const pageCountBeforeRow = pdf.getNumberOfPages();
    ensureSpace(rowHeight);
    if (pdf.getNumberOfPages() > pageCountBeforeRow) drawTableHeader();
    if (index % 2 === 0) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(PAGE_MARGIN, y - 4, contentWidth, rowHeight, 'F');
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(30, 41, 59);
    let x = PAGE_MARGIN + 2;
    const values = [
      record.date,
      record.day,
      printableText(record.status),
      printableText(record.details),
    ];
    values.forEach((value, valueIndex) => {
      const column = columns[valueIndex];
      const text = pdf.splitTextToSize(value, column.width - 3)[0] || '';
      pdf.text(text, x, y);
      x += column.width;
    });
    y += rowHeight;
  });

  addSectionTitle('Government Holidays');
  if (report.holidays.length === 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text('No listed government holidays this month.', PAGE_MARGIN, y);
    y += 6;
  } else {
    report.holidays.forEach((holiday) => {
      ensureSpace(6);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text(`${holiday.date}  -  ${printableText(holiday.name)}`, PAGE_MARGIN, y);
      y += 5;
    });
  }

  addSectionTitle('Leave Requests');
  const monthlyLeaves = report.leaveRequests;
  if (monthlyLeaves.length === 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text('No leave requests overlap this month.', PAGE_MARGIN, y);
    y += 6;
  } else {
    monthlyLeaves.forEach((leave) => {
      ensureSpace(7);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      const halfDayLabel = leave.halfDay ? ' (half day)' : '';
      pdf.text(
        `${leave.startDate} to ${leave.endDate}  -  ${leave.leaveType} leave${halfDayLabel}  -  ${leave.status}`,
        PAGE_MARGIN,
        y,
        { maxWidth: contentWidth }
      );
      y += 6;
    });
  }

  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `Office Alert  |  ${report.monthLabel}  |  Page ${page} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: 'center' }
    );
  }

  pdf.save(filename);
}
