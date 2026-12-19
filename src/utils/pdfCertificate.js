function escapePdfText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBloodDrop(ctx, cx, cy, scale, fill) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(-12, -2, -16, 6, -16, 12);
  ctx.arc(0, 12, 16, Math.PI, 0, true);
  ctx.bezierCurveTo(16, 6, 12, -2, 0, -18);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawCertificateCanvas(cert) {
  const W = 1500;
  const H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const donorName = String(cert?.donorName || 'Donor Name');
  const bloodGroup = String(cert?.bloodGroup || '—');
  const donationDate = String(cert?.donationDate || '—');
  const certId = String(cert?.certificateNumber || '—');
  const status = String(cert?.verificationStatus || 'Verified');
  const hospital = String(cert?.hospitalName || '—');

  // Background gradient
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.44, 60, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.58, '#FFF9F8');
  bg.addColorStop(1, '#FCEEEF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle medical plus watermarks
  ctx.fillStyle = '#F4D9DC';
  ctx.font = '900 58px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('+', 70, 740);
  ctx.font = '900 36px Inter, Arial, sans-serif';
  ctx.fillText('+', 120, 792);
  ctx.font = '900 58px Inter, Arial, sans-serif';
  ctx.fillText('+', 1425, 295);

  // Top-left silk waves
  const tlGrad = ctx.createLinearGradient(0, 0, 440, 220);
  tlGrad.addColorStop(0, '#6E0714');
  tlGrad.addColorStop(0.55, '#B80D24');
  tlGrad.addColorStop(1, '#E62238');
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(430, 0);
  ctx.bezierCurveTo(300, 62, 175, 110, 0, 245);
  ctx.closePath();
  ctx.fillStyle = tlGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.bezierCurveTo(118, 86, 225, 45, 360, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Bottom-right silk waves
  const brGrad = ctx.createLinearGradient(960, 1000, 1500, 720);
  brGrad.addColorStop(0, '#8A0A1A');
  brGrad.addColorStop(0.55, '#C8102E');
  brGrad.addColorStop(1, '#F24B5C');
  ctx.beginPath();
  ctx.moveTo(960, 1000);
  ctx.bezierCurveTo(1150, 955, 1295, 865, 1500, 680);
  ctx.lineTo(1500, 1000);
  ctx.closePath();
  ctx.fillStyle = brGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(1030, 1000);
  ctx.bezierCurveTo(1205, 922, 1345, 838, 1500, 738);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Outer crimson border
  ctx.strokeStyle = '#C8102E';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 18, 18, W - 36, H - 36, 22);
  ctx.stroke();

  // Top-left vertical ribbon & Gold BLOODLINK HERO Seal
  const ribGrad = ctx.createLinearGradient(92, 0, 168, 0);
  ribGrad.addColorStop(0, '#7A0716');
  ribGrad.addColorStop(0.5, '#C8102E');
  ribGrad.addColorStop(1, '#7A0716');
  ctx.fillStyle = ribGrad;
  ctx.fillRect(96, 0, 68, 305);

  // Swallowtail tails
  ctx.fillStyle = '#B80D24';
  ctx.beginPath();
  ctx.moveTo(102, 415);
  ctx.lineTo(52, 575);
  ctx.lineTo(104, 536);
  ctx.lineTo(132, 580);
  ctx.lineTo(148, 425);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(158, 415);
  ctx.lineTo(208, 575);
  ctx.lineTo(156, 536);
  ctx.lineTo(128, 580);
  ctx.lineTo(112, 425);
  ctx.closePath();
  ctx.fill();

  // Gold seal rings
  const goldGrad = ctx.createLinearGradient(45, 290, 215, 455);
  goldGrad.addColorStop(0, '#F9DF8B');
  goldGrad.addColorStop(0.5, '#D4A242');
  goldGrad.addColorStop(1, '#8F6315');

  ctx.beginPath();
  ctx.arc(130, 382, 92, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#8F6315';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(130, 382, 76, 0, Math.PI * 2);
  ctx.fillStyle = '#0F1B2D';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#F9DF8B';
  ctx.stroke();

  drawBloodDrop(ctx, 130, 348, 1.35, '#E01A2B');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(126, 348, 8, 22);
  ctx.fillRect(119, 355, 22, 8);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 18px Inter, Arial, sans-serif';
  ctx.fillText('BLOODLINK', 130, 404);
  ctx.fillStyle = '#F9DF8B';
  ctx.font = '900 22px Inter, Arial, sans-serif';
  ctx.fillText('HERO', 130, 428);
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('★ ★ ★', 130, 446);

  // Header brand (logo mark + BloodLink)
  const dropGrad = ctx.createLinearGradient(490, 56, 560, 175);
  dropGrad.addColorStop(0, '#EF233C');
  dropGrad.addColorStop(1, '#9E0B1A');
  drawBloodDrop(ctx, 540, 112, 2.75, dropGrad);
  // White stylized inner mark
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(540, 108, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(506, 98);
  ctx.quadraticCurveTo(532, 116, 533, 140);
  ctx.lineTo(547, 140);
  ctx.quadraticCurveTo(548, 116, 574, 98);
  ctx.quadraticCurveTo(552, 104, 540, 122);
  ctx.quadraticCurveTo(528, 104, 506, 98);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.font = '900 72px Inter, Arial, sans-serif';
  ctx.fillStyle = '#0F1B2D';
  ctx.fillText('Blood', 606, 126);
  const bloodW = ctx.measureText('Blood').width;
  ctx.fillStyle = '#C8102E';
  ctx.fillText('Link', 606 + bloodW, 126);
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillStyle = '#0F1B2D';
  ctx.fillText('Connecting Donors. Saving Lives.', 610, 160);

  // Top-right italic quote
  ctx.textAlign = 'right';
  ctx.font = 'italic 600 22px Georgia, serif';
  ctx.fillStyle = '#0F1B2D';
  ctx.fillText('Because someone,', 1390, 95);
  ctx.fillText('somewhere needs you...', 1390, 124);
  ctx.beginPath();
  ctx.moveTo(1200, 160);
  ctx.bezierCurveTo(1280, 166, 1345, 134, 1405, 146);
  ctx.strokeStyle = '#C8102E';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Title
  ctx.textAlign = 'center';
  ctx.font = '900 66px Inter, Arial, sans-serif';
  const part1 = 'CERTIFICATE ';
  const part2 = 'OF ';
  const part3 = 'APPRECIATION';
  const w1 = ctx.measureText(part1).width;
  ctx.font = '800 50px Inter, Arial, sans-serif';
  const w2 = ctx.measureText(part2).width;
  ctx.font = '900 66px Inter, Arial, sans-serif';
  const w3 = ctx.measureText(part3).width;
  let tx = (W - (w1 + w2 + w3)) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F1B2D';
  ctx.font = '900 66px Inter, Arial, sans-serif';
  ctx.fillText(part1, tx, 272);
  tx += w1;
  ctx.font = '800 50px Inter, Arial, sans-serif';
  ctx.fillText(part2, tx, 272);
  tx += w2;
  ctx.fillStyle = '#C8102E';
  ctx.font = '900 66px Inter, Arial, sans-serif';
  ctx.fillText(part3, tx, 272);

  // Crimson pill banner
  const pillGrad = ctx.createLinearGradient(440, 304, 1060, 304);
  pillGrad.addColorStop(0, '#9E0B1A');
  pillGrad.addColorStop(0.5, '#D92332');
  pillGrad.addColorStop(1, '#9E0B1A');
  drawRoundedRect(ctx, 440, 300, 620, 48, 24);
  ctx.fillStyle = pillGrad;
  ctx.fill();

  ctx.strokeStyle = '#C8102E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(318, 324);
  ctx.lineTo(420, 324);
  ctx.moveTo(1080, 324);
  ctx.lineTo(1182, 324);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px Inter, Arial, sans-serif';
  ctx.fillText('REAL HERO  -  LIFE SAVER', W / 2, 333);

  // Presented to + dynamic script donor name
  ctx.fillStyle = '#0F1B2D';
  ctx.font = '500 28px Inter, Arial, sans-serif';
  ctx.fillText('This certificate is presented to', W / 2, 412);

  ctx.fillStyle = '#0F1B2D';
  ctx.font = 'italic 700 84px "Great Vibes", "Playfair Display", Georgia, cursive';
  ctx.fillText(donorName.slice(0, 42), W / 2, 502);

  const lineGrad = ctx.createLinearGradient(340, 526, 1160, 526);
  lineGrad.addColorStop(0, 'rgba(200,16,46,0)');
  lineGrad.addColorStop(0.5, 'rgba(200,16,46,0.9)');
  lineGrad.addColorStop(1, 'rgba(200,16,46,0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(340, 524, 820, 3);

  // Body description
  ctx.font = '500 26px Inter, Arial, sans-serif';
  ctx.fillStyle = '#0F1B2D';
  ctx.fillText('For completing a verified voluntary blood donation', W / 2, 576);
  ctx.fillText('and helping support a life-saving effort.', W / 2, 612);

  // Right side glossy drop + gentle cradling hand
  ctx.save();
  const bigDrop = ctx.createRadialGradient(1335, 465, 16, 1360, 500, 95);
  bigDrop.addColorStop(0, '#FF6B78');
  bigDrop.addColorStop(0.5, '#D91B2C');
  bigDrop.addColorStop(1, '#850816');
  drawBloodDrop(ctx, 1360, 495, 3.8, bigDrop);
  ctx.beginPath();
  ctx.ellipse(1332, 488, 12, 28, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.36)';
  ctx.fill();
  ctx.fillStyle = 'rgba(232,125,134,0.88)';
  ctx.beginPath();
  ctx.moveTo(1235, 588);
  ctx.bezierCurveTo(1285, 622, 1360, 636, 1435, 594);
  ctx.bezierCurveTo(1465, 578, 1482, 592, 1468, 614);
  ctx.bezierCurveTo(1425, 658, 1320, 672, 1245, 616);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 6-cell rounded details box
  const bx = 265;
  const by = 648;
  const bw = 970;
  const bh = 166;
  drawRoundedRect(ctx, bx, by, bw, bh, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(200,16,46,0.75)';
  ctx.stroke();

  // Dividers
  const c1 = bx + bw / 3;
  const c2 = bx + (bw * 2) / 3;
  const midY = by + bh / 2;
  ctx.beginPath();
  ctx.moveTo(bx, midY);
  ctx.lineTo(bx + bw, midY);
  ctx.moveTo(c1, by);
  ctx.lineTo(c1, by + bh);
  ctx.moveTo(c2, by);
  ctx.lineTo(c2, by + bh);
  ctx.strokeStyle = 'rgba(200,16,46,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const drawCell = (x, y, label, value, valueColor = '#1E293B', pill = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F1B2D';
    ctx.font = '700 20px Inter, Arial, sans-serif';
    ctx.fillText(label, x, y);
    if (pill) {
      drawRoundedRect(ctx, x, y + 10, 136, 30, 15);
      ctx.fillStyle = '#047857';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 17px Inter, Arial, sans-serif';
      ctx.fillText(`✓ ${value}`, x + 18, y + 31);
    } else {
      ctx.fillStyle = valueColor;
      ctx.font = '700 21px Inter, Arial, sans-serif';
      ctx.fillText(String(value).slice(0, 24), x, y + 30);
    }
  };

  drawCell(bx + 32, by + 36, 'Donor Name', donorName);
  drawCell(c1 + 32, by + 36, 'Blood Group', bloodGroup, '#C8102E');
  drawCell(c2 + 32, by + 36, 'Donation Date', donationDate);
  drawCell(bx + 32, midY + 36, 'Certificate ID', certId);
  drawCell(c1 + 32, midY + 36, 'Status', status, '#FFFFFF', true);
  drawCell(c2 + 32, midY + 36, 'Hospital', hospital);

  // Heartbeat ECG divider
  ctx.beginPath();
  ctx.moveTo(300, 868);
  ctx.lineTo(645, 868);
  ctx.lineTo(656, 845);
  ctx.lineTo(668, 892);
  ctx.lineTo(681, 834);
  ctx.lineTo(694, 898);
  ctx.lineTo(706, 868);
  ctx.lineTo(724, 868);
  ctx.moveTo(776, 868);
  ctx.lineTo(794, 868);
  ctx.lineTo(806, 845);
  ctx.lineTo(818, 892);
  ctx.lineTo(831, 834);
  ctx.lineTo(844, 898);
  ctx.lineTo(856, 868);
  ctx.lineTo(1200, 868);
  ctx.strokeStyle = '#C8102E';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Heart outline
  ctx.beginPath();
  ctx.moveTo(750, 888);
  ctx.bezierCurveTo(750, 888, 720, 866, 720, 850);
  ctx.arc(735, 850, 15, Math.PI, 0, false);
  ctx.arc(765, 850, 15, Math.PI, 0, false);
  ctx.bezierCurveTo(780, 866, 750, 888, 750, 888);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#C8102E';
  ctx.stroke();

  // Footer tagline
  ctx.strokeStyle = 'rgba(200,16,46,0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(355, 932);
  ctx.lineTo(435, 932);
  ctx.moveTo(1065, 932);
  ctx.lineTo(1145, 932);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F1B2D';
  ctx.font = '800 22px Inter, Arial, sans-serif';
  ctx.fillText('EVERY DROP COUNTS.  EVERY LIFE MATTERS.', W / 2, 940);

  return canvas;
}

function buildImagePdfBlob(jpegBytes, imgW, imgH) {
  const pageW = 750;
  const pageH = 500;
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let byteLen = 0;

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    byteLen += bytes.length;
  };
  const pushStr = (str) => pushBytes(enc.encode(str));

  pushStr('%PDF-1.4\n');

  const addObj = (id, content) => {
    offsets[id] = byteLen;
    pushStr(`${id} 0 obj\n${content}\nendobj\n`);
  };

  addObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  addObj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  );

  offsets[4] = byteLen;
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  const drawCmd = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ`;
  addObj(5, `<< /Length ${drawCmd.length} >>\nstream\n${drawCmd}\nendstream`);

  const xrefPos = byteLen;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer << /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

function buildFallbackVectorPdfBlob(cert) {
  const lines = [
    { text: 'BLOODLINK - Connecting Donors. Saving Lives.', size: 18, y: 440, bold: true },
    { text: 'CERTIFICATE OF APPRECIATION', size: 22, y: 400, bold: true },
    { text: 'REAL HERO - LIFE SAVER', size: 12, y: 372, bold: true },
    { text: 'This certificate is presented to', size: 12, y: 332, bold: false },
    { text: cert.donorName, size: 26, y: 292, bold: true },
    {
      text: 'For completing a verified voluntary blood donation and helping support a life-saving effort.',
      size: 11,
      y: 252,
      bold: false,
    },
    { text: `Blood Group: ${cert.bloodGroup}  |  Donation Date: ${cert.donationDate}`, size: 12, y: 196, bold: true },
    { text: `Certificate ID: ${cert.certificateNumber}  |  Status: ${cert.verificationStatus}`, size: 12, y: 170, bold: false },
    { text: `Verified Hospital: ${cert.hospitalName}`, size: 12, y: 144, bold: false },
    { text: 'EVERY DROP COUNTS. EVERY LIFE MATTERS.', size: 12, y: 74, bold: true },
  ];

  const streamOps = [
    '0.78 0.06 0.18 RG 3 w 24 24 702 452 re S',
    ...lines.map((line) => {
      const font = line.bold ? '/F2' : '/F1';
      return `BT ${font} ${line.size} Tf 0.06 0.11 0.18 rg 54 ${line.y} Td (${escapePdfText(
        line.text
      )}) Tj ET`;
    }),
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 750 500] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${streamOps.length} >> stream\n${streamOps}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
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

/**
 * Generates a downloadable single-page landscape PDF 1.4 certificate matching the BloodLink template.
 */
export function buildCertificatePdfBlob(cert) {
  try {
    const canvas = drawCertificateCanvas(cert);
    if (canvas) {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const base64 = dataUrl.split(',')[1] || '';
      const raw = atob(base64);
      const jpegBytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) {
        jpegBytes[i] = raw.charCodeAt(i);
      }
      return buildImagePdfBlob(jpegBytes, canvas.width, canvas.height);
    }
  } catch {
    // Fall back to lightweight vector PDF if Canvas export is unavailable
  }
  return buildFallbackVectorPdfBlob(cert);
}

export function downloadCertificatePdf(cert) {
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
