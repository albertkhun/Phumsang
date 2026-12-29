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

// Every row of a section, in batches: from the section's own reader when it
// has one (long lists), otherwise just its rows.
const batchesOf = (section) => (section.batches ? section.batches() : [section.rows]);

// Lets other requests run in between: building a big file is long work.
const breathe = () => new Promise((resolve) => setImmediate(resolve));

// The person closed the page: stop building the file.
const assertOpen = (out) => {
  if (out.destroyed) throw Object.assign(new Error('Download cancelled.'), { cancelled: true });
};

const writeXlsx = async (report, out) => {
  // Written row by row into the response, never held in memory as a whole.
  const wb = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: out, useStyles: true });
  wb.creator = 'Phumsang';
  wb.created = new Date();
  const used = new Set();

  if (report.summary && report.summary.length) {
    const ws = wb.addWorksheet(sheetName('Summary', used));
    ws.columns = [
      { header: report.title, key: 'label', width: 36 },
      { header: report.subtitle || '', key: 'value', width: 22 },
    ];
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).commit();
    report.summary.forEach((s) => {
      const row = ws.addRow({ label: s.label, value: xlsxCell(s.value, s.type) });
      if (s.type === 'money') row.getCell(2).numFmt = '"₹"#,##0.00';
      row.commit();
    });
    ws.commit();
  }

  const formats = { money: '"₹"#,##0.00', datetime: 'dd-mmm-yyyy hh:mm' };
  for (const sec of report.sections) {
    const ws = wb.addWorksheet(sheetName(sec.title, used), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = sec.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.max(10, Math.min(40, (c.width || c.header.length) + 4)),
      style: formats[c.type] ? { numFmt: formats[c.type] } : {},
    }));
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).commit();
    for await (const rows of batchesOf(sec)) {
      for (let i = 0; i < rows.length; i += 1) {
        ws.addRow(Object.fromEntries(sec.columns.map((c) => [c.key, xlsxCell(rows[i][c.key], c.type)]))).commit();
        // eslint-disable-next-line no-await-in-loop
        if (i % 200 === 199) await breathe();
      }
      assertOpen(out);
    }
    ws.commit();
  }

  await wb.commit();
};

const writePdf = async (report, out) => {
  // Pages are sent as they fill up, so a long report never sits in memory.
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 32 });
  doc.pipe(out);

  const generated = fmtDateTime(new Date());
  let pageNumber = 0;
  const footer = () => {
    pageNumber += 1;
    const { x, y } = doc;
    const { bottom: margin } = doc.page.margins;
    // Below the margin, where text would otherwise start a new page.
    doc.page.margins.bottom = 0;
    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor('#888888')
      .text(`Page ${pageNumber} · Generated ${generated}`, doc.page.margins.left, doc.page.height - 22, {
        width: doc.page.width - doc.page.margins.left - doc.page.margins.right,
        align: 'right',
        lineBreak: false,
      });
    doc.page.margins.bottom = margin;
    doc.x = x;
    doc.y = y;
  };
  footer();
  doc.on('pageAdded', footer);

  const left = doc.page.margins.left;
  const usable = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const ensure = (h) => {
    if (doc.y + h > bottom()) doc.addPage();
  };

  doc.font('Helvetica-Bold').fontSize(16).fillColor('#00342b').text('Phumsang', left, doc.y);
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
  for (const sec of report.sections) {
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
    let idx = 0;
    for await (const rows of batchesOf(sec)) {
      for (const r of rows) {
        drawRow(sec.columns.map((c) => pdfCell(r[c.key], c.type)), { fill: idx % 2 ? '#f7f9f9' : null });
        idx += 1;
        // eslint-disable-next-line no-await-in-loop
        if (idx % 50 === 0) await breathe();
      }
      assertOpen(out);
    }
    if (idx === 0) drawRow(['No data for this period', ...sec.columns.slice(1).map(() => '')]);
    doc.moveDown(0.8);
  }

  doc.end();
};

const FILES = {
  xlsx: { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', write: writeXlsx },
  pdf: { type: 'application/pdf', write: writePdf },
};

// One big file at a time: two admins exporting a year of bookings together
// would otherwise compete with guests for the same small server.
let queue = Promise.resolve();
const inTurn = (work) => {
  const run = queue.then(work);
  queue = run.catch(() => {});
  return run;
};

// Sends the report as JSON, or as a file when ?format=xlsx|pdf.
const sendReport = async (res, report, format, filename) => {
  const file = FILES[format];
  if (!file) return res.status(200).json({ success: true, message: 'Report fetched.', data: report });
  return inTurn(async () => {
    if (res.destroyed) return;
    res.setHeader('Content-Type', file.type);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.${format}"`);
    try {
      // `close` also ends the wait when the person gave up or their connection
      // stalled, so one stuck download can't hold up everyone else's.
      res.setTimeout(3 * 60 * 1000, () => res.destroy());
      await Promise.race([file.write(report, res), new Promise((resolve) => res.once('close', resolve))]);
    } catch (err) {
      if (!err.cancelled) console.error('[export] Failed:', err);
      // The file has started: cutting the connection is the only way to tell
      // the browser it is not complete.
      res.destroy();
    }
  });
};

module.exports = { sendReport };
