import { PDFDocument, PDFPage, PDFFont, rgb, StandardFonts } from 'pdf-lib';
import QRCode from 'qrcode';

export interface RecommendationTemplateData {
  studentName?: string | null;
  fatherName?: string | null;
  dob?: string | null;
  collegeName?: string | null;
  universityName?: string | null;
  rollNumber?: string | null;
  collegeAddress?: string | null;
  phone?: string | null;
  email?: string | null;
  permanentAddress?: string | null;
  aadhaarMasked?: string | null;
  degree?: string | null;
  discipline?: string | null;
  semester?: number | string | null;
  yearOfStudy?: number | string | null;
  cgpa?: string | number | null;
  level?: string | null;
  labName?: string | null;
  sponsorName?: string | null;
  durationWeeks?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  topic?: string | null;
  applicationNo?: string | null;
}

export interface ApplicationSummaryData {
  applicationNo?: string | null;
  intakeYear?: number | null;
  studentName?: string | null;
  email?: string | null;
  phone?: string | null;
  gender?: string | null;
  dob?: string | null;
  nationality?: string | null;
  aadhaarMasked?: string | null;
  collegeName?: string | null;
  degree?: string | null;
  discipline?: string | null;
  semester?: number | string | null;
  yearOfStudy?: number | string | null;
  cgpa?: string | number | null;
  level?: string | null;
  sponsorName?: string | null;
  labName?: string | null;
  durationWeeks?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  topic?: string | null;
  synopsis?: string | null;
  status?: string | null;
  submittedAt?: string | null;
}

export interface OfferLetterData {
  applicationNo?: string | null;
  studentName?: string | null;
  collegeName?: string | null;
  degree?: string | null;
  discipline?: string | null;
  level?: string | null;
  directorateName?: string | null;
  guideName?: string | null;
  reportingDate?: string | null;
  durationWeeks?: number | null;
  issuedAt?: string | null;
}

export interface CertificatePdfData {
  serialNo: string;
  traineeName?: string | null;
  collegeName?: string | null;
  degree?: string | null;
  discipline?: string | null;
  topic?: string | null;
  directorateName?: string | null;
  guideName?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  issuedAt?: string | null;
  issuedBy?: string | null;
  verifyUrl: string;
}

const NAVY = rgb(0.08, 0.18, 0.36);
const SLATE = rgb(0.3, 0.35, 0.42);
const DARK = rgb(0.1, 0.1, 0.1);
const LIGHT_BG = rgb(0.96, 0.97, 0.99);
const BORDER_COLOR = rgb(0.8, 0.85, 0.9);

/* Letters in the exact formats ADA issues offline (shared by Admin & HR).
 * pdf-lib has no word wrap, so these helpers wrap by measured text width. */

type PdfFont = PDFFont;

const wrapText = (text: string, font: PdfFont, size: number, maxWidth: number): string[] => {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(trial, size) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
};

const drawWrapped = (
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  font: PdfFont,
  size: number,
  lineHeight: number,
  color = DARK,
): number => {
  let curY = y;
  for (const line of wrapText(text, font, size, maxWidth)) {
    page.drawText(line, { x, y: curY, size, font, color });
    curY -= lineHeight;
  }
  return curY;
};

const drawTable = (
  page: PDFPage,
  rows: [string, string][],
  x: number,
  y: number,
  totalWidth: number,
  labelWidth: number,
  font: PdfFont,
  fontBold: PdfFont,
): number => {
  let curY = y;
  for (const [label, value] of rows) {
    const valueLines = value ? wrapText(value, font, 9, totalWidth - labelWidth - 12) : [''];
    const rowH = Math.max(18, valueLines.length * 12 + 6);
    page.drawRectangle({
      x,
      y: curY - rowH,
      width: totalWidth,
      height: rowH,
      borderColor: BORDER_COLOR,
      borderWidth: 0.7,
    });
    page.drawLine({
      start: { x: x + labelWidth, y: curY },
      end: { x: x + labelWidth, y: curY - rowH },
      thickness: 0.7,
      color: BORDER_COLOR,
    });
    page.drawText(label, { x: x + 6, y: curY - 13, size: 9, font: fontBold, color: DARK });
    valueLines.forEach((line, i) => {
      page.drawText(line, { x: x + labelWidth + 6, y: curY - 13 - i * 12, size: 9, font, color: DARK });
    });
    curY -= rowH;
  }
  return curY;
};

const fmtDateLong = (iso: string | null | undefined): string => {
  if (!iso) return '______________';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${padNum(d ?? 0)} ${months[(m ?? 1) - 1]} ${y}`;
};

const padNum = (n: number): string => String(n).padStart(2, '0');

/**
 * College recommendation letter, in ADA's shared format. Printed on college
 * letterhead; the college fills the blank rows (ref no, faculty coordinator,
 * college details) and signs with seal. Student details are pre-filled from
 * the application — the portal only issues this once they are complete.
 */
export async function generateRecommendationLetterTemplatePdf(
  data: RecommendationTemplateData,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontOblique = await doc.embedFont(StandardFonts.HelveticaOblique);
  const ink = rgb(0.1, 0.1, 0.1);
  const L = 50;
  const W = 495;
  let y = 800;

  page.drawText('To be Printed on College letter head and signed by principal/HOD /TPO of College/Institute', {
    x: L, y, size: 9.5, font: fontOblique, color: ink,
  });
  y -= 28;
  page.drawText('Ref No: ________________________', { x: L, y, size: 10, font, color: ink });
  page.drawText('date', { x: 470, y, size: 10, font, color: ink });
  y -= 30;

  for (const line of ['To', 'The Director', 'Aeronautical Development Agency', 'PBNo 1718', 'Vimanapura Post', 'Bangalore -560017']) {
    page.drawText(line, { x: L, y, size: 10, font, color: ink });
    y -= 14;
  }
  y -= 8;
  page.drawText('Subject : Request for internship opportunity', { x: 90, y, size: 10, font: fontBold, color: ink });
  y -= 24;
  page.drawText('Respected Sir/Madam', { x: L, y, size: 10, font, color: ink });
  y -= 22;

  const levelText = data.level === 'PG' ? 'Post Graduate M.Tech' : 'Under graduate B.Tech';
  const semYear = [data.semester ? `${data.semester} semester` : '', data.yearOfStudy ? `${data.yearOfStudy} year` : '']
    .filter(Boolean)
    .join('/');
  y = drawWrapped(
    page,
    `We request an internship opportunity for our ${semYear || '________'} ${levelText} Students for internship scheme of Aeronautical development Agency which is part of the B Tech /MTech degree course of the institute.`,
    L, y, W, font, 10, 14, ink,
  );
  y -= 8;
  y = drawWrapped(
    page,
    `Shri/Ms ${data.studentName || '________________'} is a bonafide student of this college/university having a enrolment no. ${data.rollNumber || '________________'}. He/She is meritorious student and is eager to gain partial exposure in the defense related applications through an internship at your esteemed organization.`,
    L, y, W, font, 10, 14, ink,
  );
  y -= 8;
  const months = data.durationWeeks ? `${Math.round((data.durationWeeks / 52) * 12) || 1} months` : '________';
  y = drawWrapped(
    page,
    `We request an internship from ${fmtDateLong(data.startDate)} to ${fmtDateLong(data.endDate)} ( ${data.durationWeeks ? `${data.durationWeeks} weeks / ${months}` : '________ months'} ). Below are the details of the student faculty coordinator of the college/institute.`,
    L, y, W, font, 10, 14, ink,
  );
  y -= 14;

  page.drawText('Student Details:', { x: L, y, size: 10.5, font: fontBold, color: ink });
  y -= 6;
  y = drawTable(page, [
    ['Name', data.studentName || ''],
    ['Course', [data.degree, data.discipline].filter(Boolean).join(' - ')],
    ['College and ID Number', [data.collegeName, data.rollNumber].filter(Boolean).join('  |  ')],
    ['Mobile Number', data.phone || ''],
    ['Permanent Residential Address', data.permanentAddress || ''],
    ['Aadhar No', data.aadhaarMasked || ''],
    ['Email id', data.email || ''],
  ], L, y, W, 175, font, fontBold);
  y -= 18;

  page.drawText('Faculty Coordinator Details', { x: L, y, size: 10.5, font: fontBold, color: ink });
  y -= 6;
  y = drawTable(page, [
    ['Name of the faculty', ''],
    ['Designation', ''],
    ['Department', ''],
    ['Affiliated to Affiliation ID', ''],
    ['Email id', ''],
  ], L, y, W, 200, font, fontBold);
  y -= 14;

  page.drawText('College Details', { x: L, y, size: 10.5, font: fontBold, color: ink });
  y -= 6;
  y = drawTable(page, [
    ['College Name', data.collegeName || ''],
    ['Principal Name', ''],
    ['University affiliated to and affiliation No', data.universityName || ''],
    ['AICTE Permanent Code', ''],
    ['DTE Code', ''],
    ['Email id', ''],
    ['Contact No  land line and Mobile No', ''],
    ['Fax No', ''],
  ], L, y, W, 245, font, fontBold);
  y -= 16;

  y = drawWrapped(
    page,
    'The college has no objection if he/she joins internship at your organization and is physically present in the establishment. The college will relieve the student to undergo the internship at your establishment.',
    L, y, W, font, 9.5, 13, ink,
  );
  y -= 8;
  y = drawWrapped(
    page,
    'It is also hereby assured that student will complete full tenure of his/her internship in your organization.',
    L, y, W, font, 9.5, 13, ink,
  );
  y -= 8;
  y = drawWrapped(
    page,
    "We believe that this internship will be an excellent opportunity for our student to enhance his/her technical skills. Kindly consider this request and grant the necessary permission. We assure you our student's commitment to learning and adherence to all institutional norms.",
    L, y, W, font, 9.5, 13, ink,
  );
  y -= 16;
  page.drawText('Thanks, and Regards', { x: L, y, size: 10, font, color: ink });
  y -= 34;
  page.drawText('HOD/Principal', { x: L, y, size: 10, font, color: ink });
  y -= 14;
  page.drawText('Signature and Name', { x: L, y, size: 10, font, color: ink });
  y -= 14;
  page.drawText('With official seal.', { x: L, y, size: 10, font, color: ink });

  return doc.save();
}

/**
 * Student undertaking, in ADA's shared format (2 pages). Pre-filled with the
 * student's details; signed by the student and countersigned by
 * Principal/HOD with seal.
 */
export async function generateUndertakingPdf(data: RecommendationTemplateData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.1, 0.1);
  const L = 55;
  const W = 485;
  let page = doc.addPage([595.28, 841.89]);
  let y = 790;

  const ensure = (need: number) => {
    if (y < 70 + need) {
      page = doc.addPage([595.28, 841.89]);
      y = 790;
    }
  };
  const para = (text: string, indent = 0) => {
    const lines = wrapText(text, font, 10, W - indent);
    ensure(lines.length * 14);
    y = drawWrapped(page, text, L + indent, y, W - indent, font, 10, 14, ink);
    y -= 6;
  };

  const title = 'UNDERTAKING BY STUDENTS ON BEING PERMITTED TO DO PROJECT WORK AT ADA';
  const titleW = fontBold.widthOfTextAtSize(title, 11.5);
  page.drawText(title, { x: (595.28 - titleW) / 2, y, size: 11.5, font: fontBold, color: ink });
  y -= 28;

  para('1.    Reference is made to letter No...................................................... dated....................');
  para('2.    I am a citizen of India.');
  para('3.    I, will abide by the following instructions during my entire training/project work period.');
  y -= 4;

  const clauses: [string, string][] = [
    ['(a).', 'I will abide by the working hours from 09.00 AM to 05.00PM during project work period. I am aware that I should have minimum 100% of attendance of the stipulated training period in ADA for successful completion of the training and subsequent award of certificate. If I am unable to report for training on any day during the period for whatsoever reason, the same will be intimated to my guide/mentor through SMS/E-mail. I am aware that arrangement for accommodation, logistics have to be done by myself.'],
    ['(b).', 'I am aware that the provisions of Apprentices Act 1961 do not apply to this scheme. I am aware that I am not eligible for any stipend during the project work. I am aware that ADA will in no way be obliged to offer employment to me on completion of project work. Also, ADA will not be liable for compensation in case of personal injury caused by accident/incident arising out of and during the course of my project work at ADA.'],
    ['(c)', 'I will maintain non-objectionable conduct during the entire period of project work and ensure that I neither mention nor misrepresent anything regarding ADA on social media. I am aware that I will not be permitted to wander in the corridors or in the campus. I will have access only to the training areas, Library and ADA Canteen.'],
    ['(d)', 'I am aware that I will not have access to internet facility or any LAN in ADA. Also, I will not be allowed to bring/use mobile phones, Laptops or USB dongles or any other storage media inside ADA.'],
    ['(e)', 'I shall keep and maintain strict confidentiality of all information, knowledge and data that may come to my possession during the project work and shall not disclose or divulge any such information, knowledge or data to third parties or make use of such information for my own benefit or otherwise whatsoever.'],
    ['(f)', 'I will not reproduce store in a retrieval system or transmit in any form or by any means - electronic. Mechanical, photocopying, recording, scanning or otherwise - any copyrighted material or other confidential or proprietary material which is the property of ADA or of its clients, for my own benefit or for the benefit of any third party either during the course of my training/project work or after completion thereof. While doing project work, student shall not use or infringe any intellectual property/properties or rights of any other parties.'],
    ['(g)', 'Any demonstration of equipment or software developed by the student(s) during training will be carried out at ADA premises only, consequent to permission from Technology Director.'],
    ['(h)', 'Publications, if any will be cleared as per ADA procedures'],
    ['(i)', 'I am aware that any violation to the laid down instructions by me will lead to immediate termination of my/group project work.'],
    ['(j)', 'I will indicate ADA scientist whom I am reporting as co-guide in the project report.'],
    ['(k)', 'A Copy of training/project report generated by me will be submitted to respective Technology Director, ADA, where I had done project work.'],
    ['(l)', 'On completion of project work, I will immediately return/surrender all data, information, files, books, magazines, reports, documents, manuals, audio and video in digital media and any other knowledge databases entrusted in the course of project work and shall not retain any copy thereof in any form whatsoever.'],
    ['(m)', 'I will complete training/project work by due date and will not seek extension of date. On completion of project work I will obtain a clearance from the guide and submit it to Admin for issue of certificate.'],
    ['(n)', 'I am aware that certificate as per the standard template will be issued on completion of project work and further no request for re-issue of duplicate certificate will be made by me. I am aware that there is no marks/grading/evaluation on project work done by me. I will not approach ADA officials for any recommendations in future.'],
  ];
  for (const [label, text] of clauses) {
    ensure(44);
    page.drawText(label, { x: L + 28, y, size: 10, font, color: ink });
    y = drawWrapped(page, text, L + 58, y, W - 58, font, 10, 14, ink);
    y -= 8;
  }

  y -= 14;
  ensure(150);
  const sigField = (label: string, value: string) => {
    page.drawText(`${label}:`, { x: L, y, size: 10, font, color: ink });
    const labelW = font.widthOfTextAtSize(`${label}:`, 10);
    page.drawText(value, { x: L + labelW + 4, y, size: 10, font, color: ink });
    const dots = '.'.repeat(60);
    page.drawText(dots, { x: L + labelW + 8 + font.widthOfTextAtSize(value, 10), y, size: 10, font, color: ink });
    y -= 20;
  };
  sigField('Signature  of Student', '');
  sigField('Name of the  Student', data.studentName || '');
  sigField('University Student Registration No', data.rollNumber || '');
  sigField('Name of the college & Place', data.collegeName || '');
  page.drawText(`Semester Completed .......... ${data.semester ?? ''}`, { x: L, y, size: 10, font, color: ink });
  y -= 20;
  sigField('Subject/Branch', data.discipline || '');
  page.drawText('Date:..........................', { x: L, y, size: 10, font, color: ink });
  y -= 36;

  const counter = 'COUNTERSIGNED BY PRINCIPAL/HOD WITH SEAL';
  const counterW = fontBold.widthOfTextAtSize(counter, 11);
  ensure(60);
  page.drawText(counter, { x: (595.28 - counterW) / 2, y, size: 11, font: fontBold, color: ink });
  y -= 40;
  page.drawText('Date:', { x: L, y, size: 10, font, color: ink });

  return doc.save();
}

/**
 * Student covering letter to the Director, in ADA's shared format,
 * pre-filled from the application.
 */
export async function generateCoveringLetterPdf(data: RecommendationTemplateData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.1, 0.1);
  const L = 55;
  const W = 485;
  let y = 790;

  const title = 'Covering Letter';
  page.drawText(title, { x: (595.28 - fontBold.widthOfTextAtSize(title, 12)) / 2, y, size: 12, font: fontBold, color: ink });
  y -= 32;
  page.drawText('To', { x: L, y, size: 11, font, color: ink });
  y -= 16;
  for (const line of ['The Director', 'Aeronautical Development Agency', 'PB No 1718, Vimanapura Post', 'Bangalore 560017']) {
    page.drawText(line, { x: L, y, size: 11, font, color: ink });
    y -= 15;
  }
  y -= 12;
  page.drawText('Subject: Application for Internship', { x: 90, y, size: 11, font: fontBold, color: ink });
  y -= 30;
  page.drawText('Respected Sir/Madam', { x: L, y, size: 11, font, color: ink });
  y -= 26;

  const yearText = data.yearOfStudy ? `${data.yearOfStudy} year` : 'final year';
  const body = `My name is ${data.studentName || '______________'} and I am a ${yearText} ${data.degree || 'B.E.'} Student in ${data.discipline || '______________'} at ${data.collegeName || '______________'}, ${data.universityName || '______________'}, currently maintaining a CGPA of ${data.cgpa ?? '____'}. I am writing to express my strong interest in pursuing an internship at ADA in the area of ${data.topic || '______________'}.`;
  y = drawWrapped(page, body, L, y, W, font, 11, 15, ink);
  y -= 30;

  page.drawText('Place', { x: L, y, size: 11, font, color: ink });
  y -= 15;
  const today = new Date();
  page.drawText('Date', { x: L, y, size: 11, font, color: ink });
  const dateStr = `${padNum(today.getDate())}/${padNum(today.getMonth() + 1)}/${today.getFullYear()}`;
  page.drawText(dateStr, { x: L + font.widthOfTextAtSize('Date', 11) + 6, y, size: 11, font, color: ink });

  const rightX = 420;
  let ry = y + 15;
  page.drawText('Your sincerely', { x: rightX, y: ry, size: 11, font, color: ink });
  ry -= 15;
  page.drawText(data.studentName || '______________', { x: rightX, y: ry, size: 11, font, color: ink });
  ry -= 22;
  page.drawText('Email:', { x: rightX - 30, y: ry, size: 11, font, color: ink });
  page.drawText(data.email || '', { x: rightX + 6, y: ry, size: 11, font, color: ink });
  ry -= 15;
  page.drawText('Mobile', { x: rightX - 30, y: ry, size: 11, font, color: ink });
  page.drawText(data.phone || '', { x: rightX + 6, y: ry, size: 11, font, color: ink });

  return doc.save();
}


/**
 * Covering Letter / Application Summary PDF.
 */
export async function generateApplicationSummaryPdf(
  data: ApplicationSummaryData,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontOblique = await doc.embedFont(StandardFonts.HelveticaOblique);

  let y = 800;

  // Header
  page.drawText('AERONAUTICAL DEVELOPMENT AGENCY', { x: 140, y, size: 14, font: fontBold, color: NAVY });
  y -= 15;
  page.drawText('Ministry of Defence, Government of India — Bengaluru', { x: 165, y, size: 9.5, font, color: SLATE });
  y -= 20;

  page.drawRectangle({
    x: 50,
    y: y - 26,
    width: 495,
    height: 30,
    color: LIGHT_BG,
    borderColor: BORDER_COLOR,
    borderWidth: 1,
  });
  page.drawText(`APPLICATION SUMMARY — ${data.applicationNo || 'Draft'}`, {
    x: 130,
    y: y - 16,
    size: 11,
    font: fontBold,
    color: NAVY,
  });
  y -= 45;

  const drawField = (label: string, val: string | number | null | undefined, xPos: number, curY: number) => {
    page.drawText(label, { x: xPos, y: curY, size: 8.5, font: fontBold, color: DARK });
    page.drawText(`: ${val != null ? String(val) : 'N/A'}`, { x: xPos + 105, y: curY, size: 8.5, font, color: DARK });
  };

  // Section 1: Referral & Status
  page.drawText('1. REFERRAL & METADATA', { x: 50, y, size: 9.5, font: fontBold, color: NAVY });
  y -= 15;
  drawField('Intake Year', data.intakeYear ? String(data.intakeYear) : '2026', 55, y);
  drawField('Current Status', data.status, 300, y);
  y -= 16;
  drawField('Sponsoring Lab', data.labName, 55, y);
  drawField('Referred By', data.sponsorName, 300, y);
  y -= 24;

  // Section 2: Personal Particulars
  page.drawText('2. CANDIDATE PARTICULARS', { x: 50, y, size: 9.5, font: fontBold, color: NAVY });
  y -= 15;
  drawField('Candidate Name', data.studentName, 55, y);
  drawField('Gender / DOB', `${data.gender || '—'} / ${data.dob || '—'}`, 300, y);
  y -= 16;
  drawField('Email Address', data.email, 55, y);
  drawField('Mobile Phone', data.phone, 300, y);
  y -= 16;
  drawField('Nationality', data.nationality, 55, y);
  drawField('Aadhaar (Masked)', data.aadhaarMasked, 300, y);
  y -= 24;

  // Section 3: Academic Profile
  page.drawText('3. ACADEMIC PROFILE', { x: 50, y, size: 9.5, font: fontBold, color: NAVY });
  y -= 15;
  drawField('College / Univ', (data.collegeName || 'Accredited Institution').slice(0, 32), 55, y);
  drawField('Degree / Branch', `${data.degree || ''} - ${data.discipline || ''}`, 300, y);
  y -= 16;
  drawField('Semester / Year', `Sem ${data.semester ?? '—'} (Yr ${data.yearOfStudy ?? '—'})`, 55, y);
  drawField('CGPA / Percentage', data.cgpa, 300, y);
  y -= 24;

  // Section 4: Training Preferences
  page.drawText('4. TRAINING PROJECT DETAILS', { x: 50, y, size: 9.5, font: fontBold, color: NAVY });
  y -= 15;
  drawField('Training Level', data.level, 55, y);
  drawField('Duration (Weeks)', `${data.durationWeeks ?? 16} Weeks`, 300, y);
  y -= 16;
  drawField('Proposed Period', `${data.startDate || 'TBD'} to ${data.endDate || 'TBD'}`, 55, y);
  y -= 18;
  page.drawText('Project Topic / Area:', { x: 55, y, size: 8.5, font: fontBold, color: DARK });
  y -= 14;
  page.drawText(data.topic || 'Aeronautical Project Work', { x: 55, y, size: 8.5, font, color: DARK, maxWidth: 480, lineHeight: 12 });
  y -= 30;

  if (data.synopsis) {
    page.drawText('Project Synopsis (Applicant Summary):', { x: 55, y, size: 8.5, font: fontBold, color: DARK });
    y -= 14;
    page.drawText(data.synopsis.slice(0, 450), { x: 55, y, size: 8, font, color: DARK, maxWidth: 480, lineHeight: 11 });
    y -= 45;
  }

  // Section 5: Student Declaration
  page.drawText('5. CANDIDATE DECLARATION', { x: 50, y, size: 9.5, font: fontBold, color: NAVY });
  y -= 15;
  page.drawText(
    'I hereby declare that all information furnished in this application is true, complete and correct. I am an Indian citizen. I understand that internship at ADA carries no stipend or employment commitment and 100% attendance is mandatory.',
    { x: 55, y, size: 8, font: fontOblique, color: DARK, maxWidth: 480, lineHeight: 11 },
  );
  y -= 40;

  page.drawText(`Date: ${data.submittedAt ? new Date(data.submittedAt).toLocaleDateString() : new Date().toLocaleDateString()}`, {
    x: 55,
    y,
    size: 8.5,
    font,
    color: SLATE,
  });
  page.drawText(`Candidate Signature: ${data.studentName || 'Student'} (Digitally Verified)`, {
    x: 290,
    y,
    size: 8.5,
    font: fontBold,
    color: NAVY,
  });

  return doc.save();
}

/**
 * Official Offer Letter PDF.
 */
export async function generateOfferLetterPdf(data: OfferLetterData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontOblique = await doc.embedFont(StandardFonts.HelveticaOblique);

  let y = 800;

  // Letterhead
  page.drawText('AERONAUTICAL DEVELOPMENT AGENCY', { x: 135, y, size: 14, font: fontBold, color: NAVY });
  y -= 15;
  page.drawText('Ministry of Defence, Government of India', { x: 185, y, size: 9.5, font, color: SLATE });
  y -= 13;
  page.drawText('P.B. No. 1718, Vimanapura Post, Bengaluru - 560 017, Karnataka, India', { x: 125, y, size: 8.5, font, color: SLATE });
  y -= 20;

  page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1.5, color: NAVY });
  y -= 25;

  // Ref and Date
  const currentYear = new Date().getFullYear();
  page.drawText(`Ref: ADA/ADM/TRNG/${currentYear}/${data.applicationNo || 'PROV'}`, { x: 50, y, size: 9, font: fontBold, color: DARK });
  page.drawText(`Date: ${new Date(data.issuedAt || Date.now()).toLocaleDateString()}`, { x: 420, y, size: 9, font, color: DARK });
  y -= 30;

  // Addressee
  page.drawText('To,', { x: 50, y, size: 9.5, font: fontBold, color: DARK });
  y -= 15;
  page.drawText(data.studentName || 'Candidate', { x: 50, y, size: 9.5, font: fontBold, color: NAVY });
  y -= 14;
  page.drawText(data.collegeName || 'Accredited Institution', { x: 50, y, size: 9, font, color: DARK });
  y -= 14;
  page.drawText(`Programme: ${data.degree || 'Degree'} (${data.discipline || 'Engineering'})`, { x: 50, y, size: 9, font, color: SLATE });
  y -= 28;

  // Subject
  page.drawText('Sub: Provisional Offer of Internship / Project Work Training at ADA, Bengaluru - Reg.', {
    x: 50,
    y,
    size: 10,
    font: fontBold,
    color: NAVY,
  });
  y -= 25;

  page.drawText('Dear Candidate,', { x: 50, y, size: 9, font, color: DARK });
  y -= 18;

  const letterBody = [
    `With reference to your application No. ${data.applicationNo || 'N/A'} recommended by your institution, we are pleased to offer you provisional admission to undergo ${data.level || 'Internship'} Training at the Aeronautical Development Agency (ADA), Bengaluru, on the following terms:`,
    `1. Assigned Directorate: ${data.directorateName || 'ADA Technical Directorate'}`,
    `2. Designated Guide: ${data.guideName || 'Designated Guide'}`,
    `3. Approved Duration: ${data.durationWeeks ?? 16} Weeks`,
    `4. Scheduled Reporting Date: ${data.reportingDate || 'To be scheduled'}`,
  ];

  for (const p of letterBody) {
    page.drawText(p, { x: 50, y, size: 9, font: p.startsWith('With') ? font : fontBold, color: DARK });
    y -= 18;
  }

  y -= 10;
  page.drawText('IMPORTANT REPORTING INSTRUCTIONS & SECURITY PROTOCOLS:', {
    x: 50,
    y,
    size: 9,
    font: fontBold,
    color: NAVY,
  });
  y -= 16;

  const instructions = [
    '• Reporting Venue: Security Reception, ADA, Vimanapura Post, Bengaluru at 09:00 hrs on the reporting date.',
    '• Mandatory Documents: Valid Photo ID proof (Original Aadhaar / Voter ID), College ID card, 2 passport photos, Police Verification / Conduct Certificate.',
    '• Electronic Gadgets: Mobile phones with cameras, laptops, USB pen drives and external storage media are strictly prohibited inside ADA technical premises.',
    '• Stipend & Accommodation: As per Govt. of India / DRDO policy, no stipend, travel allowance or hostel accommodation is provided.',
    '• 100% Attendance: Mandatory for issuance of the completion certificate at the end of the training tenure.',
  ];

  for (const ins of instructions) {
    page.drawText(ins, { x: 50, y, size: 8, font, color: DARK, maxWidth: 490, lineHeight: 11 });
    y -= 18;
  }

  y -= 25;
  page.drawText('Yours faithfully,', { x: 400, y, size: 9, font, color: DARK });
  y -= 40;
  page.drawText('Senior Administrative Officer (Admin & HR)', { x: 330, y, size: 9, font: fontBold, color: NAVY });
  y -= 13;
  page.drawText('Aeronautical Development Agency, Bengaluru', { x: 330, y, size: 8.5, font, color: SLATE });

  return doc.save();
}

/**
 * Official Certificate of Completion with embedded QR Code.
 */
export async function generateCertificatePdf(data: CertificatePdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  // Landscape A4: 841.89 x 595.28
  const width = 841.89;
  const height = 595.28;
  const page = doc.addPage([width, height]);

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Generate QR Code as PNG buffer
  const qrDataUrl = await QRCode.toDataURL(data.verifyUrl, {
    margin: 1,
    width: 140,
    color: { dark: '#0a192f', light: '#ffffff' },
  });
  const qrBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, '');
  const qrImage = await doc.embedPng(Buffer.from(qrBase64, 'base64'));

  // Outer border
  page.drawRectangle({
    x: 20,
    y: 20,
    width: width - 40,
    height: height - 40,
    borderColor: NAVY,
    borderWidth: 3,
  });

  // Inner border
  page.drawRectangle({
    x: 26,
    y: 26,
    width: width - 52,
    height: height - 52,
    borderColor: rgb(0.85, 0.7, 0.35), // Gold accent
    borderWidth: 1.5,
  });

  let y = 530;

  // Header
  page.drawText('AERONAUTICAL DEVELOPMENT AGENCY', {
    x: width / 2 - 180,
    y,
    size: 18,
    font: fontBold,
    color: NAVY,
  });
  y -= 18;
  page.drawText('MINISTRY OF DEFENCE, GOVERNMENT OF INDIA', {
    x: width / 2 - 150,
    y,
    size: 11,
    font: fontBold,
    color: SLATE,
  });
  y -= 14;
  page.drawText('P.B. No. 1718, Vimanapura Post, Bengaluru - 560 017', {
    x: width / 2 - 130,
    y,
    size: 9.5,
    font,
    color: SLATE,
  });
  y -= 30;

  // Certificate Title
  page.drawText('CERTIFICATE OF COMPLETION', {
    x: width / 2 - 150,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.75, 0.55, 0.15), // Deep Gold
  });
  y -= 18;

  // Serial Number
  page.drawText(`Serial No: ${data.serialNo}`, {
    x: width / 2 - 60,
    y,
    size: 9.5,
    font: fontBold,
    color: DARK,
  });
  y -= 35;

  // Body
  page.drawText('This is to certify that Mr. / Ms.', {
    x: 120,
    y,
    size: 12,
    font,
    color: DARK,
  });
  page.drawText(data.traineeName || 'Trainee', {
    x: 295,
    y: y - 1,
    size: 13.5,
    font: fontBold,
    color: NAVY,
  });
  y -= 24;

  const collegeText = `student of ${data.collegeName || 'Accredited Institution'}, pursuing ${data.degree || 'Degree'} in ${data.discipline || 'Engineering'},`;
  page.drawText(collegeText, {
    x: 120,
    y,
    size: 11,
    font,
    color: DARK,
  });
  y -= 24;

  page.drawText('has successfully completed the project work / internship training titled:', {
    x: 120,
    y,
    size: 11,
    font,
    color: DARK,
  });
  y -= 24;

  // Topic highlight
  page.drawText(`"${data.topic || 'Project Work'}"`, {
    x: 140,
    y,
    size: 12,
    font: fontBold,
    color: NAVY,
    maxWidth: 580,
  });
  y -= 28;

  const directorateText = `in the Directorate of ${data.directorateName || 'ADA Technical Directorate'}, under the project guidance of ${data.guideName || 'Designated Guide'},`;
  page.drawText(directorateText, {
    x: 120,
    y,
    size: 11,
    font,
    color: DARK,
  });
  y -= 24;

  const datesText = `from ${data.startDate || 'start'} to ${data.endDate || 'completion'}. During the training period, conduct and attendance were SATISFACTORY.`;
  page.drawText(datesText, {
    x: 120,
    y,
    size: 11,
    font,
    color: DARK,
  });
  y -= 45;

  // QR Code on bottom left
  page.drawImage(qrImage, {
    x: 70,
    y: 50,
    width: 80,
    height: 80,
  });

  page.drawText('Scan QR to verify authenticity', {
    x: 55,
    y: 40,
    size: 7.5,
    font: fontBold,
    color: NAVY,
  });
  page.drawText(`Issued on: ${new Date(data.issuedAt || Date.now()).toLocaleDateString()}`, {
    x: 55,
    y: 30,
    size: 7.5,
    font,
    color: SLATE,
  });

  // Signatures on bottom right
  const sigY = 95;
  // Guide
  page.drawText(data.guideName || 'Project Guide', { x: 260, y: sigY, size: 9.5, font: fontBold, color: DARK });
  page.drawText('Project Guide', { x: 260, y: sigY - 12, size: 8.5, font, color: SLATE });
  page.drawText(`Dir. of ${data.directorateName || 'ADA'}`, { x: 260, y: sigY - 24, size: 8, font, color: SLATE });

  // Directorate Head
  page.drawText('Head of Directorate', { x: 450, y: sigY, size: 9.5, font: fontBold, color: DARK });
  page.drawText('Aeronautical Development Agency', { x: 450, y: sigY - 12, size: 8.5, font, color: SLATE });
  page.drawText('Bengaluru', { x: 450, y: sigY - 24, size: 8, font, color: SLATE });

  // Director Admin & HR
  page.drawText(data.issuedBy || 'Director (Admin & HR)', { x: 640, y: sigY, size: 9.5, font: fontBold, color: NAVY });
  page.drawText('Director (Admin & HR)', { x: 640, y: sigY - 12, size: 8.5, font, color: SLATE });
  page.drawText('ADA / Ministry of Defence', { x: 640, y: sigY - 24, size: 8, font, color: SLATE });

  return doc.save();
}
