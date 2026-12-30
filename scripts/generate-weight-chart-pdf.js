#!/usr/bin/env node
/**
 * Generates /assets/TatvamOverseasInc_SS_Sheet_Weight_Chart.pdf
 * A4, 2 pages, zero external dependencies.
 * SS 304 (7.93 g/cm3) and SS 202 (7.80 g/cm3) theoretical weights
 * for 4x8 ft (2.9729 m2) and 5x10 ft (4.6452 m2) sheets at 0.5 to 5.0 mm.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const OUT_PATH = path.join(__dirname, '..', 'assets', 'TatvamOverseasInc_SS_Sheet_Weight_Chart.pdf');

const THICKNESSES = [0.5, 0.8, 1.0, 1.2, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];
const AREA_4X8 = 2.9729;
const AREA_5X10 = 4.6452;
const DENSITY_304 = 7.93;
const DENSITY_202 = 7.80;

function roundHalfUp(val) {
  return (Math.floor(val * 100 + 0.5 + 1e-12) / 100).toFixed(2);
}

function escPdf(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function textCmd(font, size, x, y, str, r = 0.06, g = 0.09, b = 0.16) {
  return `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escPdf(str)}) Tj ET\n`;
}

function rectCmd(x, y, w, h, r, g, b, fill = true) {
  const op = fill ? 'f' : 'S';
  const colorOp = fill ? `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg` : `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`;
  return `${colorOp} ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${op}\n`;
}

function lineCmd(x1, y1, x2, y2, r = 0.8, g = 0.84, b = 0.88, lw = 0.6) {
  return `${lw} w ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S\n`;
}

function drawHeader(title, subtitle, pageNum) {
  let s = '';
  // Top dark slate banner
  s += rectCmd(0, 755, 595.28, 86.89, 0.059, 0.090, 0.165, true);
  // Emerald accent bar
  s += rectCmd(0, 751, 595.28, 4, 0.020, 0.588, 0.412, true);
  s += textCmd('F2', 16, 42, 808, 'TATVAM OVERSEAS INC', 1, 1, 1);
  s += textCmd('F1', 9, 42, 792, 'Authorized Stockist of Stainless Steel Sheets  |  Mumbai, India', 0.65, 0.95, 0.82);
  s += textCmd('F1', 9, 42, 774, 'https://www.tatvamoverseasinc.com   |   WhatsApp: +91 99303 01181', 0.82, 0.86, 0.90);
  s += textCmd('F2', 9, 515, 808, `Page ${pageNum} of 2`, 0.82, 0.86, 0.90);

  // Document title
  s += textCmd('F2', 17, 42, 718, title, 0.059, 0.090, 0.165);
  s += textCmd('F1', 10, 42, 701, subtitle, 0.28, 0.33, 0.41);
  return s;
}

function drawFooter(pageNum) {
  let s = '';
  s += lineCmd(42, 54, 553.28, 54, 0.8, 0.84, 0.88, 0.6);
  s += textCmd('F2', 8.5, 42, 40, 'Note: Theoretical weights; thickness tolerance changes actual weight.', 0.2, 0.25, 0.33);
  s += textCmd('F1', 8, 42, 27, `Tatvam Overseas Inc  |  https://www.tatvamoverseasinc.com  |  Page ${pageNum} of 2`, 0.4, 0.45, 0.52);
  return s;
}

function drawWeightTable(startY, gradeLabel, density) {
  let s = '';
  const left = 42;
  const colWidths = [110, 130, 130, 141.28];
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const rowH = 26;

  // Table title
  s += textCmd('F2', 12, left, startY + 12, `${gradeLabel} Theoretical Sheet Weight (Density: ~${density.toFixed(2)} g/cm3)`, 0.059, 0.090, 0.165);

  // Header row
  const hdrY = startY - rowH;
  s += rectCmd(left, hdrY, totalW, rowH, 0.059, 0.090, 0.165, true);
  const headers = [
    'Thickness (mm)',
    '4x8 ft (1219x2438 mm)',
    '5x10 ft (1524x3048 mm)',
    'Weight per m2 (kg/m2)',
  ];
  let cx = left;
  headers.forEach((h, i) => {
    s += textCmd('F2', 9, cx + 8, hdrY + 9, h, 1, 1, 1);
    cx += colWidths[i];
  });

  // Data rows
  THICKNESSES.forEach((t, idx) => {
    const ry = hdrY - (idx + 1) * rowH;
    if (idx % 2 === 1) {
      s += rectCmd(left, ry, totalW, rowH, 0.96, 0.97, 0.98, true);
    }
    s += rectCmd(left, ry, totalW, rowH, 0.82, 0.86, 0.90, false);
    const w4x8 = roundHalfUp(AREA_4X8 * t * density);
    const w5x10 = roundHalfUp(AREA_5X10 * t * density);
    const wm2 = roundHalfUp(1.0 * t * density);
    const cells = [`${t.toFixed(1)} mm`, `${w4x8} kg`, `${w5x10} kg`, `${wm2} kg`];
    let xPos = left;
    cells.forEach((val, ci) => {
      const font = ci === 0 ? 'F2' : 'F1';
      s += textCmd(font, 9.5, xPos + 8, ry + 9, val, 0.06, 0.09, 0.16);
      if (ci > 0) {
        s += lineCmd(xPos, ry, xPos, ry + rowH, 0.85, 0.88, 0.91, 0.5);
      }
      xPos += colWidths[ci];
    });
  });

  return s;
}

function buildPage1() {
  let s = drawHeader(
    'Stainless Steel Sheet Weight Chart (SS 304 & SS 202)',
    'Example thicknesses (0.5 mm to 5.0 mm) for standard 4x8 ft and 5x10 ft sheet sizes',
    1
  );

  // Formula box
  s += rectCmd(42, 618, 511.28, 66, 0.93, 0.98, 0.96, true);
  s += rectCmd(42, 618, 4, 66, 0.020, 0.588, 0.412, true);
  s += textCmd('F2', 10.5, 56, 664, 'Sheet Weight Formula & Standard Reference Areas', 0.02, 0.38, 0.27);
  s += textCmd('F1', 9.5, 56, 648, 'Weight (kg) = Length (m) x Width (m) x Thickness (mm) x Density (g/cm3)', 0.1, 0.15, 0.22);
  s += textCmd('F1', 9, 56, 632, '4x8 ft = 1219 x 2438 mm (2.9729 m2)   |   5x10 ft = 1524 x 3048 mm (4.6452 m2)   |   SS 304: ~7.93 g/cm3   |   SS 202: ~7.80 g/cm3', 0.2, 0.25, 0.33);

  // SS 304 Table
  s += drawWeightTable(582, 'SS 304', DENSITY_304);

  // Note under table
  s += textCmd('F2', 9.5, 42, 260, 'Important Notes for Buyers:', 0.059, 0.090, 0.165);
  s += textCmd('F1', 9, 42, 244, '- The thicknesses listed (0.5 to 5.0 mm) are examples used for weight calculation, not a fixed stock list.', 0.22, 0.27, 0.35);
  s += textCmd('F1', 9, 42, 229, '- Thickness as per your requirement. Always specify thickness in mm; gauge numbers differ between gauge standards.', 0.22, 0.27, 0.35);
  s += textCmd('F1', 9, 42, 214, '- Theoretical weights; thickness tolerance changes actual weight on the weighbridge.', 0.22, 0.27, 0.35);

  s += drawFooter(1);
  return s;
}

function buildPage2() {
  let s = drawHeader(
    'SS 202 Sheet Weight Chart & Ordering Checklist',
    'Theoretical weights for SS 202 (0.5 mm to 5.0 mm) and buyer specification guide',
    2
  );

  // SS 202 Table
  s += drawWeightTable(656, 'SS 202', DENSITY_202);

  // Ordering Checklist box
  s += rectCmd(42, 165, 511.28, 166, 0.97, 0.98, 0.99, true);
  s += rectCmd(42, 165, 511.28, 166, 0.82, 0.86, 0.90, false);
  s += textCmd('F2', 11, 56, 310, 'What to State When Requesting a Stainless Steel Sheet Quote', 0.059, 0.090, 0.165);

  const items = [
    '1. Grade: e.g., SS 304, SS 304L, SS 316L, or SS 202.',
    '2. Thickness (mm) and tolerance required: always state in mm rather than gauge.',
    '3. Sheet size: e.g., 4x8 ft (1219 x 2438 mm), 5x10 ft (1524 x 3048 mm), or cut-to-length.',
    '4. Surface finish: 2B (cold-rolled), BA (bright annealed), No.4 (brushed), HL (hairline), 8K mirror, or PVD.',
    '5. Quantity: number of sheets or total tonnage.',
    '6. Certificates & testing: Mill test certificates supplied with each lot; PMI & third-party inspection on request.',
    '7. Application: fabrication method, bending, welding, or surface exposure.',
  ];
  items.forEach((line, idx) => {
    s += textCmd('F1', 9.2, 56, 290 - idx * 17, line, 0.18, 0.23, 0.30);
  });

  s += textCmd('F2', 9.5, 42, 128, 'Online Sheet Weight Calculator & Inquiries', 0.059, 0.090, 0.165);
  s += textCmd('F1', 9, 42, 112, 'Use our free calculator: https://www.tatvamoverseasinc.com/calculator', 0.22, 0.27, 0.35);
  s += textCmd('F1', 9, 42, 97, 'Request a quote: https://www.tatvamoverseasinc.com/contact   |   WhatsApp: +91 99303 01181', 0.22, 0.27, 0.35);

  s += drawFooter(2);
  return s;
}

function buildPdf(streams) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const font1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const font2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  const contentIds = [];

  // Reserve Pages ID (will be object 3)
  const pagesId = addObj('PAGES_PLACEHOLDER');

  for (const stream of streams) {
    const buf = Buffer.from(stream, 'latin1');
    const cId = addObj(`<< /Length ${buf.length} >>\nstream\n${stream}endstream`);
    contentIds.push(cId);
    const pId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R >> >> /Contents ${cId} 0 R >>`
    );
    pageIds.push(pId);
  }

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  const infoId = addObj(
    `<< /Title (Stainless Steel Sheet Weight Chart - SS 304 and SS 202 | Tatvam Overseas Inc) /Author (Tatvam Overseas Inc) /Subject (Theoretical sheet weights for SS 304 and SS 202 in 4x8 ft and 5x10 ft sizes) /Creator (Tatvam Overseas Inc Weight Chart Generator) >>`
  );

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

const pdfBuffer = buildPdf([buildPage1(), buildPage2()]);
fs.writeFileSync(OUT_PATH, pdfBuffer);
console.log(`Generated ${OUT_PATH} (${pdfBuffer.length} bytes)`);
