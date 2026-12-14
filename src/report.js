/* =====================================================================
   Lift Maintenance Inspection - PDF report builder (jsPDF, vector)
   ---------------------------------------------------------------------
   Digitally redraws the printed "Check List of Monthly Maintenance
   Lift" form. Every column position, row height and type size below was
   measured from the reference form, scaled to an A4 portrait page:

     title block (company name, services line, logo at right)
     address cell | Date / Service ID / UIN NUMBER
     Site Name / Technician Name rows with TIME IN / TIME OUT
     "Check List of Monthly Maintenance Lift" band
     Sr. No | Description of Check | Inspection | Remarks  (18 rows)
     Remarks:- , trial and rectification lines
     SERVICED BY (TECH) / VERIFIED BY / CUSTOMER  -  Name / Sign.

   Only the filled-in values change. They are written in ballpoint blue,
   as on the paper original; completed checks get a green tick, the
   others an empty box.
   ===================================================================== */
(function (global) {
  'use strict';

  var LMI = global.LMI = global.LMI || {};
  var PT = 25.4 / 72;            /* millimetres per point            */
  var CAP = 0.642;               /* FormSans cap height (em)         */

  var COLOR = {
    text: [17, 17, 17],
    line: [20, 20, 20],
    ink: [28, 56, 138],          /* ballpoint blue for filled values */
    tick: [24, 140, 60],         /* completed check                  */
    box: [60, 60, 60]
  };

  /* ---------------- geometry (mm, A4 portrait) ----------------------- */
  var PAGE = { w: 210, h: 297, top: 16, limit: 276 };

  var X = {
    left: 10,
    sr: 23.2,          /* Sr. No | Description                          */
    label: 27.1,       /* Site Name / Technician / Name / Sign. labels   */
    sig1: 75.7,        /* SERVICED BY | VERIFIED BY                      */
    desc: 129.9,       /* Description | Inspection  = address | Date     */
    insp: 151.3,       /* Inspection | Remarks = ID label | ID value     */
    time: 169.6,       /* TIME IN / OUT label | value                    */
    right: 200
  };
  X.sig2 = X.desc;     /* VERIFIED BY | CUSTOMER (same line on the form) */

  var H = {
    title: 10.3,
    idRows: [7.4, 6.2, 6.65],     /* Date, Service ID, UIN NUMBER        */
    site: 8.4,
    tech: 8.75,
    band: 8.1,
    thead: 8.2,
    row: 7.62,
    remarks: 16.8,
    option: 5.65,
    sigHead: 5.9,
    sigName: 6.4,
    sigSign: 8.0
  };

  var TITLE_FACE = 'helvetica';  /* built-in; matches the form's title type */

  var SIZE = {
    name: 14.3, services: 7.1, address: 11.3, label: 8, value: 11,
    band: 12.4, th: 10.5, thSr: 9.2, td: 8.7, remarksLabel: 8,
    option: 8.7, optionValue: 10.5, sigHead: 8.2, sigLabel: 7.8,
    sigValue: 10.5, footer: 7.5
  };

  var LINE = { inner: 0.25, outer: 0.45 };

  /* ---------------- formatting --------------------------------------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '');
  }

  function formatTime(hhmm) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
    if (!m) return String(hhmm || '');
    var h = parseInt(m[1], 10);
    var suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + m[2] + ' ' + suffix;
  }

  function clean(v) {
    return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();
  }

  function reportFileName(data) {
    var site = clean(data && data.siteName)
      .replace(/[^A-Za-z0-9]+/g, '_')
      .slice(0, 60)
      .replace(/^_+|_+$/g, '') || 'Site';
    var date = /^\d{4}-\d{2}-\d{2}$/.test(data && data.inspectionDate) ? data.inspectionDate : 'undated';
    return 'Lift_Maintenance_Report_' + site + '_' + date + '.pdf';
  }

  /* ---------------- drawing context ---------------------------------- */
  function Pen(doc, family) {
    this.doc = doc;
    this.family = family;
  }

  Pen.prototype.font = function (style, size, color, family) {
    this.doc.setFont(family || this.family, style === 'bold' ? 'bold' : 'normal');
    this.doc.setFontSize(size);
    var c = color || COLOR.text;
    this.doc.setTextColor(c[0], c[1], c[2]);
    return this;
  };

  Pen.prototype.width = function (str) {
    return this.doc.getTextWidth(str);
  };

  /* largest size <= `size` (and >= `min`) at which every string fits `maxW` */
  Pen.prototype.fit = function (strings, maxW, style, size, min, family) {
    var s = size;
    var list = [].concat(strings);
    for (;;) {
      this.font(style, s, null, family);
      var widest = 0;
      for (var i = 0; i < list.length; i++) widest = Math.max(widest, this.width(list[i]));
      if (widest <= maxW || s <= min) return s;
      s = Math.max(min, s - 0.25);
    }
  };

  Pen.prototype.text = function (str, x, baseline, align) {
    if (!str) return;
    this.doc.text(String(str), x, baseline, { align: align || 'left', baseline: 'alphabetic' });
  };

  /* baseline that centres cap-height text vertically on `mid` */
  function midBaseline(mid, size) { return mid + (CAP * size * PT) / 2; }

  Pen.prototype.rect = function (x1, y1, x2, y2, lw) {
    this.doc.setDrawColor(COLOR.line[0], COLOR.line[1], COLOR.line[2]);
    this.doc.setLineWidth(lw || LINE.inner);
    this.doc.rect(x1, y1, x2 - x1, y2 - y1, 'S');
  };

  /* label centred in a cell, optionally over several lines */
  Pen.prototype.centred = function (lines, x1, x2, y1, y2, style, size, color) {
    lines = [].concat(lines);
    this.font(style, size, color);
    var pitch = size * PT * 1.18;
    var first = midBaseline((y1 + y2) / 2, size) - ((lines.length - 1) * pitch) / 2;
    for (var i = 0; i < lines.length; i++) {
      this.text(lines[i], (x1 + x2) / 2, first + i * pitch, 'center');
    }
  };

  /* single-line value, shrunk to fit its cell if necessary */
  Pen.prototype.value = function (str, x1, x2, y1, y2, align) {
    str = clean(str);
    if (!str) return;
    var padX = 2.4;
    var size = this.fit(str, (x2 - x1) - 2 * padX, 'normal', SIZE.value, 7);
    this.font('normal', size, COLOR.ink);
    var base = midBaseline((y1 + y2) / 2, size);
    if (align === 'center') this.text(str, (x1 + x2) / 2, base, 'center');
    else this.text(str, x1 + padX, base, 'left');
  };

  /* empty checkbox, with a green tick when the activity was completed */
  Pen.prototype.checkbox = function (cx, cy, checked) {
    var d = this.doc;
    var s = 4.0;
    d.setDrawColor(COLOR.box[0], COLOR.box[1], COLOR.box[2]);
    d.setLineWidth(0.25);
    d.rect(cx - s / 2, cy - s / 2, s, s, 'S');
    if (!checked) return;
    d.setDrawColor(COLOR.tick[0], COLOR.tick[1], COLOR.tick[2]);
    d.setLineWidth(0.6);
    d.setLineCap('round');
    d.setLineJoin('round');
    d.lines([[1.05, 1.15], [2.2, -2.85]], cx - 1.45, cy + 0.05, [1, 1], 'S', false);
    d.setLineCap('butt');
    d.setLineJoin('miter');
  };

  /* ---------------- sections ----------------------------------------- */
  function drawTitleBlock(pen, y, logo, company) {
    var y2 = y + H.title;
    pen.rect(X.left, y, X.right, y2);

    var logoRight = X.right - 1.6;
    var logoLeft = logoRight;
    if (logo && logo.dataUrl) {
      var lh = 7.4;
      var lw = lh * (logo.width / logo.height);
      logoLeft = logoRight - lw;
      pen.doc.addImage(logo.dataUrl, 'PNG', logoLeft, y + (H.title - lh) / 2, lw, lh, 'company-logo');
    }

    /* company name and services line: a wide grotesque bold on the form
       (Helvetica/Arial), centred, never running into the logo */
    var cx = 109.6;
    var half = Math.min(cx - X.left, logoLeft - 3 - cx) - 1;
    var nameSize = pen.fit(company.name, half * 2, 'bold', SIZE.name, 10, TITLE_FACE);
    pen.font('bold', nameSize, null, TITLE_FACE);
    pen.text(company.name, cx, y + 5.6, 'center');
    if (company.services) {
      var svcSize = pen.fit(company.services, half * 2, 'bold', SIZE.services, 5.5, TITLE_FACE);
      pen.font('bold', svcSize, null, TITLE_FACE);
      pen.text(company.services, cx, y + 9.0, 'center');
    }
    return y2;
  }

  function addressLines(company) {
    var phones = (company.contacts || []).map(function (c) {
      return c.phone + (c.name ? ' (' + c.name + ')' : '');
    }).join(', ');
    var lines = [];
    if (company.address) lines.push(company.address);
    if (phones) lines.push('Phone: ' + phones);
    if (company.email) lines.push('Email: ' + company.email);
    return lines;
  }

  function drawAddressBlock(pen, y, data, company) {
    var h = H.idRows[0] + H.idRows[1] + H.idRows[2];
    var y2 = y + h;

    pen.rect(X.left, y, X.desc, y2);
    var lines = addressLines(company);
    var size = pen.fit(lines, (X.desc - X.left) - 4, 'normal', SIZE.address, 8);
    var pitch = Math.min(5.09, (h - 2.5) / Math.max(lines.length, 1));
    var first = midBaseline(y + h / 2, size) - ((lines.length - 1) * pitch) / 2;
    pen.font('normal', size);
    lines.forEach(function (ln, i) {
      pen.text(ln, (X.left + X.desc) / 2, first + i * pitch, 'center');
    });

    var ids = [
      ['Date', formatDate(data.inspectionDate)],
      ['Service ID', data.serviceId],
      ['UIN NUMBER', data.uinNumber]
    ];
    var ry = y;
    ids.forEach(function (row, i) {
      var ry2 = ry + H.idRows[i];
      pen.rect(X.desc, ry, X.insp, ry2);
      pen.rect(X.insp, ry, X.right, ry2);
      pen.centred(row[0], X.desc, X.insp, ry, ry2, 'normal', SIZE.label);
      pen.value(row[1], X.insp, X.right, ry, ry2);
      ry = ry2;
    });
    return y2;
  }

  function drawSiteRows(pen, y, data) {
    var rows = [
      { h: H.site, label: ['Site Name'], value: data.siteName, tLabel: 'TIME IN', tValue: formatTime(data.timeIn) },
      { h: H.tech, label: ['Technician', 'Name'], value: data.technicianName, tLabel: 'TIME OUT', tValue: formatTime(data.timeOut) }
    ];
    rows.forEach(function (r) {
      var y2 = y + r.h;
      pen.rect(X.left, y, X.label, y2);
      pen.rect(X.label, y, X.insp, y2);
      pen.rect(X.insp, y, X.time, y2);
      pen.rect(X.time, y, X.right, y2);
      pen.centred(r.label, X.left, X.label, y, y2, 'normal', SIZE.label);
      pen.value(r.value, X.label + 1, X.insp, y, y2);
      pen.centred(r.tLabel, X.insp, X.time, y, y2, 'normal', SIZE.label);
      pen.value(r.tValue, X.time, X.right, y, y2);
      y = y2;
    });
    return y;
  }

  function drawBand(pen, y, title) {
    var y2 = y + H.band;
    pen.rect(X.left, y, X.right, y2);
    pen.centred(title, X.left, X.right, y, y2, 'bold', SIZE.band);
    return y2;
  }

  function drawTableHead(pen, y) {
    var y2 = y + H.thead;
    pen.rect(X.left, y, X.sr, y2);
    pen.rect(X.sr, y, X.desc, y2);
    pen.rect(X.desc, y, X.insp, y2);
    pen.rect(X.insp, y, X.right, y2);
    pen.centred('Sr. No', X.left, X.sr, y, y2, 'bold', SIZE.thSr);
    pen.centred('Description of Check', X.sr, X.desc, y, y2, 'bold', SIZE.th);
    pen.centred('Inspection', X.desc, X.insp, y, y2, 'bold', SIZE.th);
    pen.centred('Remarks', X.insp, X.right, y, y2, 'bold', SIZE.th);
    return y2;
  }

  var DESC_PAD_L = 2.2;
  var DESC_PAD_R = 1.4;
  var ROW_PITCH = SIZE.td * PT * 1.12;

  /* the original line breaks when they fit, otherwise wrap to the column */
  function rowLines(pen, item) {
    var maxW = (X.desc - X.sr) - DESC_PAD_L - DESC_PAD_R;
    pen.font('normal', SIZE.td);
    if (item.lines) {
      var ok = item.lines.every(function (l) { return pen.width(l) <= maxW; });
      if (ok) return item.lines;
    }
    return pen.doc.splitTextToSize(item.text, maxW);
  }

  function rowHeight(lines) {
    return Math.max(H.row, lines.length * ROW_PITCH + 2.3);
  }

  function drawRow(pen, y, index, lines, checked) {
    var y2 = y + rowHeight(lines);
    pen.rect(X.left, y, X.sr, y2);
    pen.rect(X.sr, y, X.desc, y2);
    pen.rect(X.desc, y, X.insp, y2);
    pen.rect(X.insp, y, X.right, y2);

    pen.centred(String(index + 1), X.left, X.sr, y, y2, 'normal', SIZE.td);

    pen.font('normal', SIZE.td);
    var first = midBaseline((y + y2) / 2, SIZE.td) - ((lines.length - 1) * ROW_PITCH) / 2;
    lines.forEach(function (ln, i) {
      pen.text(ln, X.sr + DESC_PAD_L, first + i * ROW_PITCH, 'left');
    });

    pen.checkbox((X.desc + X.insp) / 2, (y + y2) / 2, checked);
    return y2;
  }

  /* remarks + trial + rectification + signatures, kept together */
  function bottomLayout(pen, data) {
    var remarks = clean(data.remarks);
    pen.font('normal', SIZE.remarksLabel);
    var labelW = pen.width('Remarks:-');
    var textX = X.left + 2.1 + labelW + 4;
    var lines = [];
    if (remarks) {
      pen.font('normal', SIZE.optionValue);
      lines = pen.doc.splitTextToSize(remarks, (X.right - 2.5) - textX);
    }
    var pitch = SIZE.optionValue * PT * 1.25;
    var remarksH = Math.max(H.remarks, 5.4 + Math.max(lines.length - 1, 0) * pitch + 3.6);
    return {
      textX: textX,
      lines: lines,
      pitch: pitch,
      remarksH: remarksH,
      total: remarksH + 2 * H.option + H.sigHead + H.sigName + H.sigSign
    };
  }

  function drawBottom(pen, y, data, layout) {
    /* Remarks:- */
    var y2 = y + layout.remarksH;
    pen.rect(X.left, y, X.right, y2);
    pen.font('normal', SIZE.remarksLabel);
    pen.text('Remarks:-', X.left + 2.1, y + 5.4, 'left');
    if (layout.lines.length) {
      pen.font('normal', SIZE.optionValue, COLOR.ink);
      layout.lines.forEach(function (ln, i) {
        pen.text(ln, layout.textX, y + 5.4 + i * layout.pitch, 'left');
      });
    }
    y = y2;

    /* 1. trial / 2. rectification */
    var options = [
      ['1. Over All Trial is Satisfactory (Yes/No)', data.trial],
      ['2. Immediate rectification (Required/Not Required)', data.rectification]
    ];
    options.forEach(function (o) {
      var oy2 = y + H.option;
      pen.rect(X.left, y, X.right, oy2);
      pen.font('normal', SIZE.option);
      var base = midBaseline((y + oy2) / 2, SIZE.option);
      pen.text(o[0], X.left + 2.1, base, 'left');
      var answer = clean(o[1]);
      if (answer) {
        var ax = X.left + 2.1 + pen.width(o[0]) + 6;
        pen.font('normal', SIZE.optionValue, COLOR.ink);
        pen.text(answer, ax, base, 'left');
      }
      y = oy2;
    });

    /* signature grid */
    var cols = [X.left, X.label, X.sig1, X.sig2, X.right];
    var rows = [H.sigHead, H.sigName, H.sigSign];
    var heads = ['SERVICED BY (TECH)', 'VERIFIED BY', 'CUSTOMER'];
    var labels = ['', 'Name', 'Sign.'];
    for (var r = 0; r < rows.length; r++) {
      var ry2 = y + rows[r];
      for (var c = 0; c < 4; c++) pen.rect(cols[c], y, cols[c + 1], ry2);
      if (r === 0) {
        for (var h = 0; h < 3; h++) {
          pen.centred(heads[h], cols[h + 1], cols[h + 2], y, ry2, 'bold', SIZE.sigHead);
        }
      } else {
        pen.centred(labels[r], cols[0], cols[1], y, ry2, 'normal', SIZE.sigLabel);
      }
      if (r === 1) pen.value(data.technicianName, cols[1], cols[2], y, ry2, 'center');
      y = ry2;
    }
    return y;
  }

  /* ---------------- builder ------------------------------------------ */
  function setupFonts(doc, fonts) {
    if (fonts && fonts.regular && fonts.bold) {
      try {
        doc.addFileToVFS('FormSans-Regular.ttf', fonts.regular);
        doc.addFont('FormSans-Regular.ttf', 'FormSans', 'normal');
        doc.addFileToVFS('FormSans-Bold.ttf', fonts.bold);
        doc.addFont('FormSans-Bold.ttf', 'FormSans', 'bold');
        return 'FormSans';
      } catch (e) { /* fall through to the built-in font */ }
    }
    return 'helvetica';
  }

  /**
   * data: { siteName, inspectionDate (YYYY-MM-DD), technicianName,
   *         checked: [bool, ...] (one per checklist item),
   *         serviceId, uinNumber, timeIn, timeOut (HH:MM),
   *         remarks, trial ('Yes'|'No'), rectification ('Required'|'Not Required') }
   */
  function buildReport(data, deps) {
    deps = deps || {};
    var JsPDF = deps.jsPDF || (global.jspdf && global.jspdf.jsPDF);
    if (!JsPDF) throw new Error('The PDF library (jsPDF) did not load.');
    var company = deps.company || LMI.COMPANY;
    var checklist = deps.checklist || LMI.CHECKLIST;
    var title = deps.checklistTitle || LMI.CHECKLIST_TITLE;
    var logo = deps.logo === undefined ? LMI.LOGO : deps.logo;
    var fonts = deps.fonts === undefined ? LMI.FONTS : deps.fonts;
    data = data || {};
    var checked = data.checked || [];

    var doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    var pen = new Pen(doc, setupFonts(doc, fonts));
    doc.setProperties({
      title: 'Lift Maintenance Report - ' + clean(data.siteName) + ' - ' + formatDate(data.inspectionDate),
      subject: title,
      author: clean(data.technicianName) + ' - ' + company.name,
      creator: company.name + ' - Lift Maintenance Inspection'
    });

    var frames = [];
    var pageTop = PAGE.top;
    var y;

    function closePage(bottom) {
      pen.rect(X.left, pageTop, X.right, bottom, LINE.outer);
      frames.push(bottom);
    }

    function newPage(withTableHead) {
      closePage(y);
      doc.addPage('a4', 'portrait');
      pageTop = PAGE.top;
      y = drawTitleBlock(pen, pageTop, logo, company);
      y = drawBand(pen, y, title + ' (continued)');
      if (withTableHead) y = drawTableHead(pen, y);
    }

    /* page 1 header */
    y = drawTitleBlock(pen, pageTop, logo, company);
    y = drawAddressBlock(pen, y, data, company);
    y = drawSiteRows(pen, y, data);
    y = drawBand(pen, y, title);
    y = drawTableHead(pen, y);

    /* checklist rows */
    for (var i = 0; i < checklist.length; i++) {
      var lines = rowLines(pen, checklist[i]);
      if (y + rowHeight(lines) > PAGE.limit) newPage(true);
      y = drawRow(pen, y, i, lines, !!checked[i]);
    }

    /* remarks / options / signatures stay together */
    var bottom = bottomLayout(pen, data);
    if (y + bottom.total > PAGE.limit) newPage(false);
    y = drawBottom(pen, y, data, bottom);
    closePage(y);

    /* footer: page numbers under the frame, where the form prints its codes */
    var pages = doc.getNumberOfPages();
    for (var p = 1; p <= pages; p++) {
      doc.setPage(p);
      pen.font('normal', SIZE.footer);
      pen.text('Page ' + p + ' of ' + pages, X.right, frames[p - 1] + 4.2, 'right');
    }
    doc.setPage(pages);
    return doc;
  }

  LMI.buildReport = buildReport;
  LMI.reportFileName = reportFileName;
  LMI.formatDate = formatDate;
  LMI.formatTime = formatTime;
  LMI.REPORT_LAYOUT = { X: X, H: H, SIZE: SIZE, PAGE: PAGE };
})(typeof window !== 'undefined' ? window : globalThis);
