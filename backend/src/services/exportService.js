const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

// Turns report sections into downloadable Excel / PDF files.
//
// A report is { title, subtitle, summary?: [{ label, value, type }], sections }
// and each section is { key, title, columns: [{ header, key, type, width }], rows }.
// Column types: 'text' (default) | 'number' | 'money' | 'date' | 'datetime'.
// The same structure is returned as JSON for the on-screen tables.

const fmtDate = (v) => (v ? String(v).slice(0, 10) : '');
const fmtDateTime = (v) =>
  v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) : '';
// PDFKit's built-in fonts have no ₹ glyph, so PDFs use "Rs."
const fmtMoneyPdf = (v) =>
  `Rs. ${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const pdfCell = (value, type) => {
  if (value === null || value === undefined || value === '') return '';
  if (type === 'money') return fmtMoneyPdf(value);
  if (type === 'number') return Number(value).toLocaleString('en-IN');
  if (type === 'date') return fmtDate(value);
  if (type === 'datetime') return fmtDateTime(value);
  return String(value);
};

const xlsxCell = (value, type) => {
  if (value === null || value === undefined || value === '') return null;
  if (type === 'money' || type === 'number') return Number(value);
  if (type === 'date') return fmtDate(value);
  if (type === 'datetime') return new Date(value);
  return String(value);
};

const sheetName = (title, used) => {
  let base = String(title).replace(/[[\]:*?/\\]/g, ' ').slice(0, 28) || 'Sheet';
  let name = base;
  let i = 2;
  while (used.has(name)) name = `${base.slice(0, 26)} ${i++}`;
  used.add(name);
  return name;
};

const toXlsx = async (report) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PhumdhiX';
  wb.created = new Date();
  const used = new Set();

  if (report.summary && report.summary.length) {
    const ws = wb.addWorksheet(sheetName('Summary', used));
    ws.columns = [
      { header: report.title, key: 'label', width: 36 },
      { header: report.subtitle || '', key: 'value', width: 22 },
    ];
    ws.getRow(1).font = { bold: true };
    report.summary.forEach((s) => {
      const row = ws.addRow({ label: s.label, value: xlsxCell(s.value, s.type) });
      if (s.type === 'money') row.getCell(2).numFmt = '"₹"#,##0.00';
    });
  }

  report.sections.forEach((sec) => {
    const ws = wb.addWorksheet(sheetName(sec.title, used));
    ws.columns = sec.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.max(10, Math.min(40, (c.width || c.header.length) + 4)),
    }));
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    sec.rows.forEach((r) => ws.addRow(Object.fromEntries(sec.columns.map((c) => [c.key, xlsxCell(r[c.key], c.type)]))));
    sec.columns.forEach((c, i) => {
      const column = ws.getColumn(i + 1);
      if (c.type === 'money') column.numFmt = '"₹"#,##0.00';
      if (c.type === 'datetime') column.numFmt = 'dd-mmm-yyyy hh:mm';
    });
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
};

const toPdf = (report) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 32, bufferPages: true });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const usable = doc.page.width - left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;
    const ensure = (h) => {
      if (doc.y + h > bottom()) doc.addPage();
    };

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#00342b').text('PhumdhiX', left, doc.y);
    doc.font('Helvetica-Bold').fontSize(13).fillColor('#191c1d').text(report.title);
    if (report.subtitle) doc.font('Helvetica').fontSize(9).fillColor('#555555').text(report.subtitle);
    doc.moveDown(0.8);

    if (report.summary && report.summary.length) {
      const colW = usable / 4;
      report.summary.forEach((s, i) => {
        if (i % 4 === 0) ensure(30);
        const x = left + (i % 4) * colW;
        const y = doc.y;
        doc.font('Helvetica').fontSize(7.5).fillColor('#555555').text(s.label.toUpperCase(), x, y, { width: colW - 8 });
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#191c1d').text(pdfCell(s.value, s.type) || '0', x, y + 10, { width: colW - 8 });
        if (i % 4 === 3 || i === report.summary.length - 1) doc.y = y + 30;
        else doc.y = y;
      });
      doc.x = left;
      doc.moveDown(0.6);
    }

    const rowH = 15;
    report.sections.forEach((sec) => {
      const weights = sec.columns.map((c) => c.width || Math.max(8, c.header.length));
      const totalW = weights.reduce((a, b) => a + b, 0);
      const widths = weights.map((w) => (usable * w) / totalW);

      const drawRow = (cells, { bold = false, fill = null } = {}) => {
        if (doc.y + rowH > bottom()) {
          doc.addPage();
          drawHeader();
        }
        const y = doc.y;
        if (fill) doc.rect(left, y - 2, usable, rowH).fill(fill);
        let x = left;
        cells.forEach((text, i) => {
          const numeric = ['money', 'number'].includes(sec.columns[i].type);
          doc
            .font(bold ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(7.5)
            .fillColor('#191c1d')
            .text(text, x + 3, y + 2, {
              width: widths[i] - 6,
              height: rowH - 2,
              ellipsis: true,
              lineBreak: false,
              align: numeric ? 'right' : 'left',
            });
          x += widths[i];
        });
        doc.y = y + rowH;
        doc.x = left;
      };
      const drawHeader = () => drawRow(sec.columns.map((c) => c.header), { bold: true, fill: '#e6efec' });

      ensure(rowH * 3 + 20);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#00342b').text(sec.title, left, doc.y);
      doc.moveDown(0.3);
      drawHeader();
      if (sec.rows.length === 0) {
        drawRow(['No data for this period', ...sec.columns.slice(1).map(() => '')]);
      }
      sec.rows.forEach((r, idx) =>
        drawRow(sec.columns.map((c) => pdfCell(r[c.key], c.type)), { fill: idx % 2 ? '#f7f9f9' : null })
      );
      doc.moveDown(0.8);
    });

    // Page numbers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#888888')
        .text(`Page ${i + 1} of ${range.count} · Generated ${fmtDateTime(new Date())}`, left, doc.page.height - 22, {
          width: usable,
          align: 'right',
          lineBreak: false,
        });
    }
    doc.end();
  });

// Sends the report as JSON, or as a file when ?format=xlsx|pdf.
const sendReport = async (res, report, format, filename) => {
  if (format === 'xlsx') {
    const buf = await toXlsx(report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
    return res.send(buf);
  }
  if (format === 'pdf') {
    const buf = await toPdf(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
    return res.send(buf);
  }
  return res.status(200).json({ success: true, message: 'Report fetched.', data: report });
};

module.exports = { toXlsx, toPdf, sendReport };
