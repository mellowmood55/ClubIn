import { jsPDF } from 'jspdf';

type AttendanceCertificateInput = {
  studentName: string;
  eventName: string;
  eventDate: string;
};

export function downloadAttendanceCertificate(input: AttendanceCertificateInput) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const navy = '#1B2238';
  const gold = '#C5A028';

  doc.setFillColor(navy);
  doc.rect(0, 0, 210, 45, 'F');

  doc.setDrawColor(gold);
  doc.setLineWidth(1.5);
  doc.rect(8, 8, 194, 281, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor('#FFFFFF');
  doc.setFontSize(20);
  doc.text('KCA University ClubIn', 105, 20, { align: 'center' });

  doc.setFontSize(14);
  doc.text('Certificate of Attendance', 105, 30, { align: 'center' });

  doc.setTextColor(navy);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('This certifies that', 105, 80, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(input.studentName, 105, 95, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('attended', 105, 110, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(input.eventName, 105, 125, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(`Date: ${new Date(input.eventDate).toLocaleString()}`, 105, 140, { align: 'center' });

  doc.setDrawColor(gold);
  doc.setLineWidth(0.8);
  doc.line(30, 200, 180, 200);

  doc.setFontSize(10);
  doc.setTextColor('#6b7280');
  doc.text('Issued by KCA University ClubIn Attendance Engine', 105, 210, { align: 'center' });

  const safeEvent = input.eventName.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  doc.save(`kca-clubin-certificate-${safeEvent || 'event'}.pdf`);
}
