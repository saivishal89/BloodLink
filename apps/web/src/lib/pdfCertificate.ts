import { CertificateEntity } from '@/types/bloodlink';

function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Builds a valid single-page PDF 1.4 binary containing the verified
 * BloodLink Hero Certificate of Appreciation.
 */
export function buildCertificatePdfBlob(cert: CertificateEntity): Blob {
  const lines = [
    { text: 'BLOODLINK', size: 22, y: 740, bold: true },
    { text: 'CERTIFICATE OF APPRECIATION', size: 16, y: 706, bold: true },
    { text: 'REAL HERO - LIFE SAVER', size: 12, y: 682, bold: true },
    { text: 'This certificate is proudly presented to', size: 11, y: 636, bold: false },
    { text: cert.donorName, size: 24, y: 602, bold: true },
    {
      text: 'For completing a verified voluntary blood donation and helping support a life-saving effort.',
      size: 10,
      y: 566,
      bold: false,
    },
    { text: `Blood Group: ${cert.bloodGroup}`, size: 11, y: 510, bold: true },
    { text: `Donation Date: ${cert.donationDate}`, size: 11, y: 488, bold: false },
    { text: `Verified Hospital: ${cert.hospitalName}`, size: 11, y: 466, bold: false },
    { text: `Certificate ID: ${cert.certificateNumber}`, size: 11, y: 444, bold: false },
    { text: `Verification Status: ${cert.verificationStatus}`, size: 11, y: 422, bold: true },
    { text: 'Every Drop Counts. Every Life Matters.', size: 11, y: 340, bold: true },
  ];

  const streamOps = [
    '0.85 0.14 0.20 RG 3 w 36 300 540 468 re S',
    '0.09 0.13 0.20 RG 1 w 46 310 520 448 re S',
    ...lines.map((line) => {
      const font = line.bold ? '/F2' : '/F1';
      return `BT ${font} ${line.size} Tf 0.09 0.13 0.20 rg 64 ${line.y} Td (${escapePdfText(
        line.text
      )}) Tj ET`;
    }),
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${streamOps.length} >> stream\n${streamOps}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadCertificatePdf(cert: CertificateEntity): void {
  const blob = buildCertificatePdfBlob(cert);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${cert.certificateNumber}-BloodLink-Certificate.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
