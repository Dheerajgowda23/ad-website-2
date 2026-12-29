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
  collegePhone?: string | null;
  collegeEmail?: string | null;
  collegeFax?: string | null;
  principalName?: string | null;
  affiliationNo?: string | null;
  aicteCode?: string | null;
  dteCode?: string | null;
  facultyName?: string | null;
  facultyDesignation?: string | null;
  facultyDepartment?: string | null;
  facultyEmail?: string | null;
  facultyPhone?: string | null;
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
  fatherName?: string | null;
  email?: string | null;
  phone?: string | null;
  altPhone?: string | null;
  gender?: string | null;
  dob?: string | null;
  nationality?: string | null;
  category?: string | null;
  aadhaarMasked?: string | null;
  permanentAddress?: string | null;
  localAddress?: string | null;
  collegeName?: string | null;
  collegeAddress?: string | null;
  collegePhone?: string | null;
  universityName?: string | null;
  rollNumber?: string | null;
  degree?: string | null;
  discipline?: string | null;
  branchCode?: string | null;
  semester?: number | string | null;
  yearOfStudy?: number | string | null;
  cgpa?: string | number | null;
  achievements?: string | null;
  referenceIssuedBy?: string | null;
  level?: string | null;
  sponsorName?: string | null;
  labName?: string | null;
  durationWeeks?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  topic?: string | null;
  synopsis?: string | null;
  employeeChildFlag?: boolean;
  status?: string | null;
  submittedAt?: string | null;
  photoBytes?: Uint8Array | null;
  documentsChecklist?: {
    collegeLetter?: boolean;
    marksheet?: boolean;
    aadhaarCard?: boolean;
    collegeIdCard?: boolean;
    photo?: boolean;
    undertaking?: boolean;
  };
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
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '______________';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${padNum(d ?? 0)} ${months[(m ?? 1) - 1] ?? ''} ${y}`;
};

const padNum = (n: number): string => String(n).padStart(2, '0');

const formatWithUnit = (raw: number | string | null | undefined, unit: string): string => {
  if (raw === null || raw === undefined || String(raw).trim() === '') return '';
  const text = String(raw).trim();
  return text.toLowerCase().includes(unit.toLowerCase()) ? text : `${text} ${unit}`;
};

/**
 * College recommendation letter, in ADA's shared format (2 pages). Printed on
 * college letterhead; the college fills the blank rows (ref no, faculty
 * coordinator, college details) and signs with seal. Student details are
 * pre-filled from the application — the portal only issues this once complete.
 */
export async function generateRecommendationLetterTemplatePdf(
  data: RecommendationTemplateData,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  let page = doc.addPage([595.28, 841.89]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontOblique = await doc.embedFont(StandardFonts.HelveticaOblique);
  const ink = rgb(0.1, 0.1, 0.1);
  const L = 50;
  const W = 495;
  let y = 795;

  const ensure = (need: number) => {
    if (y < 60 + need) {
      page = doc.addPage([595.28, 841.89]);
      y = 795;
    }
  };

  const drawTablePaginated = (rows: [string, string][], labelWidth: number) => {
    for (const [label, value] of rows) {
      const valueLines = value ? wrapText(value, font, 9, W - labelWidth - 12) : [''];
      const rowH = Math.max(18, valueLines.length * 12 + 6);
      ensure(rowH + 4);
      y = drawTable(page, [[label, value]], L, y, W, labelWidth, font, fontBold);
    }
  };

  page.drawText('To be Printed on College letter head and signed by principal/HOD /TPO of College/Institute', {
    x: L, y, size: 9.5, font: fontOblique, color: ink,
  });
  y -= 26;
  page.drawText('Ref No: ________________________', { x: L, y, size: 10, font, color: ink });
  page.drawText('date', { x: 470, y, size: 10, font, color: ink });
  y -= 26;

  for (const line of ['To', 'The Director', 'Aeronautical Development Agency', 'PBNo 1718', 'Vimanapura Post', 'Bangalore -560017']) {
    page.drawText(line, { x: L, y, size: 10, font, color: ink });
    y -= 14;
  }
  y -= 8;
  page.drawText('Subject : Request for internship opportunity', { x: 90, y, size: 10, font: fontBold, color: ink });
  y -= 22;
  page.drawText('Respected Sir/Madam', { x: L, y, size: 10, font, color: ink });
  y -= 20;

  const semYear = [formatWithUnit(data.semester, 'semester'), formatWithUnit(data.yearOfStudy, 'year')]
    .filter(Boolean)
    .join('/');
  const isUg = data.level === 'UG';
  const isPg = data.level === 'PG';
  const levelCourse = isPg
    ? `Post Graduate ${data.degree || 'M.Tech'}`
    : isUg
      ? `Under graduate ${data.degree || 'B.Tech'}`
      : 'Under graduate B.Tech/Post Graduate MTech';
  const degreeCourse = isPg || isUg ? (data.degree || (isPg ? 'M.Tech' : 'B.Tech')) : 'B Tech /MTech';

  y = drawWrapped(
    page,
    `We request an internship opportunity for our ${semYear || '________'} ${levelCourse} Students for internship scheme of Aeronautical development Agency which is part of the ${degreeCourse} degree course of the institute.`,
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

  ensure(30);
  page.drawText('Student Details:', { x: L, y, size: 10.5, font: fontBold, color: ink });
  y -= 6;
  drawTablePaginated([
    ['Name', data.studentName || ''],
    ['Course', [data.degree, data.discipline].filter(Boolean).join(' - ')],
    ['College and ID Number', [data.collegeName, data.rollNumber].filter(Boolean).join('  |  ')],
    ['Mobile Number', data.phone || ''],
    ['Permanent Residential Address', data.permanentAddress || ''],
    ['Aadhar No', data.aadhaarMasked || ''],
    ['Email id', data.email || ''],
  ], 175);
  y -= 16;

  ensure(30);
  page.drawText('Faculty Coordinator Details', { x: L, y, size: 10.5, font: fontBold, color: ink });
  y -= 6;
  drawTablePaginated([
    ['Name of the faculty', data.facultyName || ''],
    ['Designation', data.facultyDesignation || ''],
    ['Department', data.facultyDepartment || ''],
    ['Affiliated to Affiliation ID', data.affiliationNo || ''],
    ['Email id', data.facultyEmail || ''],
    ['Contact No  land Line and Mobile No', data.facultyPhone || ''],
    ['Fax No', data.collegeFax || ''],
  ], 205);
  y -= 16;

  ensure(30);
  page.drawText('College Details', { x: L, y, size: 10.5, font: fontBold, color: ink });
  y -= 6;
  drawTablePaginated([
    ['College Name', data.collegeName || ''],
    ['Principal Name', data.principalName || ''],
    ['University affiliated to and affiliation No', data.affiliationNo || data.universityName || ''],
    ['AICTE Permanent Code', data.aicteCode || ''],
    ['DTE Code', data.dteCode || ''],
    ['Email id', data.collegeEmail || ''],
    ['Contact No  land line and Mobile No', data.collegePhone || ''],
    ['Fax No', data.collegeFax || ''],
  ], 245);
  y -= 16;

  const closing1 = 'The college has no objection if he/she joins internship at your organization and is physically present in the establishment. The college will relieve the student to undergo the internship at your establishment.';
  const closing2 = 'It is also hereby assured that student will complete full tenure of his/her internship in your organization.';
  const closing3 = "We believe that this internship will be an excellent opportunity for our student to enhance his/her technical skills. Kindly consider this request and grant the necessary permission. We assure you our student's commitment to learning and adherence to all institutional norms.";

  ensure(wrapText(closing1, font, 9.5, W).length * 13 + 12);
  y = drawWrapped(page, closing1, L, y, W, font, 9.5, 13, ink);
  y -= 8;
  ensure(wrapText(closing2, font, 9.5, W).length * 13 + 12);
  y = drawWrapped(page, closing2, L, y, W, font, 9.5, 13, ink);
  y -= 8;
  ensure(wrapText(closing3, font, 9.5, W).length * 13 + 12);
  y = drawWrapped(page, closing3, L, y, W, font, 9.5, 13, ink);
  y -= 18;
  ensure(86);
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
  let pageNo = 1;
  let y = 790;

  const ensure = (need: number) => {
    if (y < 70 + need) {
      page = doc.addPage([595.28, 841.89]);
      pageNo += 1;
      const pgLabel = `-${pageNo}-`;
      page.drawText(pgLabel, {
        x: (595.28 - font.widthOfTextAtSize(pgLabel, 10)) / 2,
        y: 814,
        size: 10,
        font,
        color: ink,
      });
      y = 782;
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
  const titleX = (595.28 - titleW) / 2;
  page.drawText(title, { x: titleX, y, size: 11.5, font: fontBold, color: ink });
  page.drawLine({
    start: { x: titleX, y: y - 2 },
    end: { x: titleX + titleW, y: y - 2 },
    thickness: 0.8,
    color: ink,
  });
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
  ensure(170);
  const sigField = (label: string, value: string, dotCount = 55) => {
    page.drawText(`${label}:`, { x: L, y, size: 10, font, color: ink });
    const labelW = font.widthOfTextAtSize(`${label}:`, 10);
    const trimmed = value.slice(0, 48);
    if (trimmed) page.drawText(trimmed, { x: L + labelW + 4, y, size: 10, font, color: ink });
    const dotsStart = L + labelW + (trimmed ? 8 + font.widthOfTextAtSize(trimmed, 10) : 4);
    const availDots = Math.max(8, Math.floor((540 - dotsStart) / font.widthOfTextAtSize('.', 10)));
    page.drawText('.'.repeat(Math.min(dotCount, availDots)), { x: dotsStart, y, size: 10, font, color: ink });
    y -= 20;
  };
  sigField('Signature  of Student', '');
  sigField('Name of the  Student', data.studentName || '');
  sigField('University Student Registration No', data.rollNumber || '');
  sigField('Name of the college & Place', [data.collegeName, data.collegeAddress].filter(Boolean).join(', '));
  sigField('Semester Completed', data.semester ? String(data.semester) : '', 24);
  sigField('Subject/Branch', data.discipline || '');
  sigField('Date', '', 30);
  y -= 20;

  const counter = 'COUNTERSIGNED BY PRINCIPAL/HOD WITH SEAL';
  const counterW = fontBold.widthOfTextAtSize(counter, 11);
  ensure(60);
  page.drawText(counter, { x: (595.28 - counterW) / 2, y, size: 11, font: fontBold, color: ink });
  y -= 36;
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

  const yearText = formatWithUnit(data.yearOfStudy, 'year') || 'final year';
  const body = `My name is ${data.studentName || '______________'} and I am a ${yearText} ${data.degree || 'B.E.'} Student in ${data.discipline || '______________'} at ${data.collegeName || '______________'}, ${data.universityName || '______________'}, currently maintaining a CGPA of ${data.cgpa ?? '____'}. I am writing to express my strong interest in pursuing an internship at ADA in the area of ${data.topic || '______________'}.`;
  y = drawWrapped(page, body, L, y, W, font, 11, 15, ink);
  y -= 30;

  const place = (data.permanentAddress ?? '').split(',').map((part) => part.trim()).filter(Boolean).pop() ?? '';
  page.drawText('Place', { x: L, y, size: 11, font, color: ink });
  if (place) page.drawText(place.replace(/\b\d{6}$/, '').trim(), { x: L + font.widthOfTextAtSize('Place', 11) + 6, y, size: 11, font, color: ink });
  y -= 15;
  const today = new Date();
  page.drawText('Date', { x: L, y, size: 11, font, color: ink });
  const dateStr = `${padNum(today.getDate())}/${padNum(today.getMonth() + 1)}/${today.getFullYear()}`;
  page.drawText(dateStr, { x: L + font.widthOfTextAtSize('Date', 11) + 6, y, size: 11, font, color: ink });

  const rightX = 355;
  let ry = y + 15;
  page.drawText('Your sincerely', { x: rightX, y: ry, size: 11, font, color: ink });
  ry -= 15;
  page.drawText(data.studentName || '______________', { x: rightX, y: ry, size: 11, font, color: ink });
  ry -= 22;
  page.drawText('Email:', { x: rightX - 35, y: ry, size: 10.5, font, color: ink });
  page.drawText((data.email || '').slice(0, 34), { x: rightX + 4, y: ry, size: 10.5, font, color: ink });
  ry -= 15;
  page.drawText('Mobile', { x: rightX - 35, y: ry, size: 10.5, font, color: ink });
  page.drawText(data.phone || '', { x: rightX + 4, y: ry, size: 10.5, font, color: ink });

  return doc.save();
}


/**
 * Application PDF in ADA's shared application format (Page 7: items 1-18,
 * passport photo box, checklist and declaration) plus Proposed Project page.
 */
export async function generateApplicationSummaryPdf(
  data: ApplicationSummaryData,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  let page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontOblique = await doc.embedFont(StandardFonts.HelveticaOblique);
  const ink = DARK;
  const L = 45;
  const W = 505;
  const col1W = 36;
  const col2W = 215;
  const col3W = W - col1W - col2W;
  let y = 805;

  const ensure = (need: number) => {
    if (y < 55 + need) {
      page = doc.addPage([595.28, 841.89]);
      y = 800;
    }
  };

  page.drawText('Format for Application for ADA Internship/Summer Training Scheme for B.Tech/MTech Students', {
    x: L,
    y,
    size: 10,
    font: fontBold,
    color: NAVY,
  });
  y -= 14;
  page.drawText(
    `Application No: ${data.applicationNo || 'Draft'}   |   Intake: ${data.intakeYear || new Date().getFullYear()}   |   Level: ${data.level || '—'}   |   Status: ${data.status || 'IN_PROGRESS'}`,
    { x: L, y, size: 8, font, color: SLATE },
  );
  y -= 12;

  const drawFormRow = (num: string, label: string, value: string, minH = 18) => {
    const labelLines = wrapText(label, font, 8.5, col2W - 10);
    const valLines = value ? wrapText(value, font, 8.5, col3W - 10) : ['—'];
    const rowH = Math.max(minH, Math.max(labelLines.length, valLines.length) * 11 + 6);
    ensure(rowH + 2);
    page.drawRectangle({ x: L, y: y - rowH, width: W, height: rowH, borderColor: BORDER_COLOR, borderWidth: 0.7 });
    page.drawLine({ start: { x: L + col1W, y }, end: { x: L + col1W, y: y - rowH }, thickness: 0.7, color: BORDER_COLOR });
    page.drawLine({ start: { x: L + col1W + col2W, y }, end: { x: L + col1W + col2W, y: y - rowH }, thickness: 0.7, color: BORDER_COLOR });
    page.drawText(num, { x: L + 6, y: y - 12, size: 8.5, font: fontBold, color: ink });
    labelLines.forEach((line, i) => page.drawText(line, { x: L + col1W + 5, y: y - 12 - i * 11, size: 8.5, font, color: ink }));
    valLines.forEach((line, i) => page.drawText(line, { x: L + col1W + col2W + 5, y: y - 12 - i * 11, size: 8.5, font, color: ink }));
    y -= rowH;
  };

  drawFormRow('1.', 'Name of the Applicant', data.studentName || '—');

  const photoRowH = 68;
  ensure(photoRowH + 2);
  page.drawRectangle({ x: L, y: y - photoRowH, width: W, height: photoRowH, borderColor: BORDER_COLOR, borderWidth: 0.7 });
  page.drawLine({ start: { x: L + col1W, y }, end: { x: L + col1W, y: y - photoRowH }, thickness: 0.7, color: BORDER_COLOR });
  page.drawLine({ start: { x: L + col1W + col2W, y }, end: { x: L + col1W + col2W, y: y - photoRowH }, thickness: 0.7, color: BORDER_COLOR });
  page.drawText('1.a', { x: L + 6, y: y - 14, size: 8.5, font: fontBold, color: ink });
  page.drawText('Passport Size Photo of the Applicant', { x: L + col1W + 5, y: y - 14, size: 8.5, font, color: ink });
  let embeddedPhoto = false;
  if (data.photoBytes && data.photoBytes.length > 0) {
    try {
      const jpg = await doc.embedJpg(data.photoBytes);
      const maxW = 54;
      const maxH = 60;
      const scale = Math.min(maxW / jpg.width, maxH / jpg.height);
      page.drawImage(jpg, {
        x: L + col1W + col2W + 8,
        y: y - photoRowH + 4,
        width: jpg.width * scale,
        height: jpg.height * scale,
      });
      embeddedPhoto = true;
    } catch {
      embeddedPhoto = false;
    }
  }
  if (!embeddedPhoto) {
    page.drawText(data.documentsChecklist?.photo ? 'Passport photo uploaded (JPG)' : 'Passport photo pending (JPG)', {
      x: L + col1W + col2W + 8,
      y: y - 34,
      size: 8.5,
      font: fontOblique,
      color: SLATE,
    });
  }
  y -= photoRowH;

  drawFormRow('2.', 'Date of Birth', data.dob || '—');
  drawFormRow('3.', 'Father Name', data.fatherName || '—');
  drawFormRow('4.', 'Aadhar No', data.aadhaarMasked || '—');
  drawFormRow('5.', 'Gender', [data.gender, data.category ? `Category: ${data.category}` : ''].filter(Boolean).join('  |  ') || '—');
  drawFormRow('6.', 'Nationality', data.nationality || 'Indian');
  drawFormRow(
    '7.',
    'Name and Address & Contact No. of the College',
    [data.collegeName, data.collegeAddress, data.collegePhone ? `Ph: ${data.collegePhone}` : ''].filter(Boolean).join('\n') || '—',
  );
  drawFormRow('8.', 'Discipline', data.discipline || '—');
  drawFormRow('9.', 'Branch Code', data.branchCode || '—');
  drawFormRow(
    '10.',
    'Degree (UG/PG), Semester & Year',
    `${data.level || '—'} (${data.degree || '—'})  |  Semester: ${data.semester ?? '—'}  |  Year: ${data.yearOfStudy ?? '—'}`,
  );
  drawFormRow(
    '11.',
    'Average CGPA (on the scale of 10) / Average % of marks of all semesters completed',
    data.cgpa !== null && data.cgpa !== undefined && data.cgpa !== '' ? String(data.cgpa) : '—',
  );
  drawFormRow('12.', 'Achievements (Awards / Professional Membership)', data.achievements || 'Nil');
  drawFormRow(
    '13.',
    'Referral Letter from Principal / HOD of the college / institute',
    data.referenceIssuedBy
      ? `${data.documentsChecklist?.collegeLetter ? 'Enclosed' : 'Pending'} (Issued by: ${data.referenceIssuedBy})`
      : data.documentsChecklist?.collegeLetter
        ? 'Enclosed (PDF)'
        : 'Pending',
  );
  drawFormRow('14.', 'Permanent Address', data.permanentAddress || '—');
  drawFormRow('15.', 'Local Address (if any)', data.localAddress || 'Same as Permanent Address / Nil');
  drawFormRow('16.', 'Contact No. of Individual / Alternative No.', [data.phone, data.altPhone].filter(Boolean).join(' / ') || '—');
  drawFormRow('17.', 'Email id of Individual', data.email || '—');

  const ck = data.documentsChecklist;
  const mark = (yes?: boolean) => (yes ? '[Yes]' : '[   ]');
  const checklistLines = [
    `${mark(ck?.collegeLetter)} Reference Letter issued by${data.referenceIssuedBy ? `: ${data.referenceIssuedBy}` : ''}`,
    `${mark(ck?.marksheet)} UG/PG Marksheet reflecting CGPA/% of marks for all previous semesters/years`,
    `${mark(ck?.aadhaarCard)} Copy of Latest Aadhar Card`,
    `${mark(ck?.collegeIdCard)} Copy of College Id Card`,
  ].join('\n');
  drawFormRow('18.', 'Check List — Enclosed documents', checklistLines);

  y -= 12;
  ensure(80);
  y = drawWrapped(
    page,
    'The above information is correct as per best of my knowledge and belief. In case, information is found to be incorrect, my candidature may be cancelled.',
    L,
    y,
    W,
    fontOblique,
    8.5,
    12,
    ink,
  );
  y -= 14;
  page.drawText(`Place: ${data.permanentAddress ? data.permanentAddress.split(',').slice(-1)[0]?.trim() || '________' : '________'}`, {
    x: L,
    y,
    size: 8.5,
    font,
    color: ink,
  });
  page.drawText(`Signature of the Applicant: ${data.studentName || 'Student'}`, {
    x: 310,
    y,
    size: 8.5,
    font: fontBold,
    color: NAVY,
  });
  y -= 12;
  page.drawText(`Date: ${data.submittedAt ? new Date(data.submittedAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}`, {
    x: L,
    y,
    size: 8.5,
    font,
    color: ink,
  });

  // Page 2: Proposed Project & Referral Details
  page = doc.addPage([595.28, 841.89]);
  y = 800;
  page.drawText('AERONAUTICAL DEVELOPMENT AGENCY — PROPOSED PROJECT & REFERRAL SUMMARY', {
    x: L,
    y,
    size: 10.5,
    font: fontBold,
    color: NAVY,
  });
  y -= 18;
  drawFormRow('P1.', 'Proposed Project Topic', data.topic || '—');
  drawFormRow('P2.', 'Duration & Period', `${data.durationWeeks ?? '—'} weeks (${fmtDateLong(data.startDate)} to ${fmtDateLong(data.endDate)})`);
  drawFormRow('P3.', 'Synopsis (max 150 words)', data.synopsis || '—');
  drawFormRow('P4.', 'University & Roll / Enrolment No.', [data.universityName, data.rollNumber].filter(Boolean).join(' | ') || '—');
  drawFormRow('P5.', 'Sponsoring Lab & Referred By', [data.labName, data.sponsorName].filter(Boolean).join(' | ') || '—');
  drawFormRow('P6.', 'Child of ADA Employee', data.employeeChildFlag ? 'Yes' : 'No');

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
