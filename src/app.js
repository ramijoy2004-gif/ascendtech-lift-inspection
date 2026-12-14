/* =====================================================================
   Lift Maintenance Inspection - page controller
   Builds the checklist, validates the form, generates the PDF in the
   browser (nothing is uploaded) and downloads it.
   ===================================================================== */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var document = global.document;
  var $ = function (id) { return document.getElementById(id); };

  var TEXT_FIELDS = ['siteName', 'technicianName', 'serviceId', 'uinNumber', 'remarks'];
  var els = {};
  var boxes = [];
  var pdfUrl = null;
  var attempted = false;
  var toastTimer = null;

  /* ------------------------------------------------------------ utils */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function isValidISODate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(y, mo - 1, d);
    return y >= 2000 && y <= 2099 &&
      dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
  }

  function val(id) { return els[id].value.replace(/\s+/g, ' ').trim(); }

  function radio(name) {
    var r = els.form.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : '';
  }

  /* characters the PDF font cannot draw (e.g. Gujarati script) */
  function unsupportedChars(str) {
    var ranges = LMI.FONTS && LMI.FONTS.ranges;
    if (!ranges || !str) return [];
    var bad = [];
    Array.from(str).forEach(function (ch) {
      var cp = ch.codePointAt(0);
      if (cp === 9 || cp === 10 || cp === 13) return;
      var ok = ranges.some(function (r) { return cp >= r[0] && cp <= r[1]; });
      if (!ok && bad.indexOf(ch) === -1) bad.push(ch);
    });
    return bad;
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 4000);
  }

  /* -------------------------------------------------------- checklist */
  var TICK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="5 12.5 10 17.5 19 7"/></svg>';

  function buildChecklist() {
    var frag = document.createDocumentFragment();
    LMI.CHECKLIST.forEach(function (item, i) {
      var li = document.createElement('li');
      li.className = 'check';

      var label = document.createElement('label');
      label.className = 'check__label';
      label.htmlFor = 'activity-' + i;

      var no = document.createElement('span');
      no.className = 'check__no';
      no.textContent = String(i + 1);

      var text = document.createElement('span');
      text.className = 'check__text';
      text.textContent = item.text;

      var input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'check__input';
      input.id = 'activity-' + i;
      input.name = 'activity';
      input.value = String(i + 1);

      var box = document.createElement('span');
      box.className = 'check__box';
      box.innerHTML = TICK_SVG;

      label.appendChild(no);
      label.appendChild(text);
      label.appendChild(input);
      label.appendChild(box);
      li.appendChild(label);
      frag.appendChild(li);
      boxes.push(input);
    });
    els.checklist.appendChild(frag);
    els.totalCount.textContent = String(boxes.length);
  }

  function updateProgress() {
    var done = 0;
    boxes.forEach(function (b) {
      if (b.checked) done++;
      b.closest('.check').classList.toggle('is-checked', b.checked);
    });
    var total = boxes.length;
    els.doneCount.textContent = String(done);
    els.progressFill.style.width = (total ? (done / total) * 100 : 0) + '%';
    els.progress.classList.toggle('is-complete', total > 0 && done === total);
  }

  function setAll(state) {
    boxes.forEach(function (b) { b.checked = state; });
    updateProgress();
    onFormEdited();
  }

  /* ------------------------------------------------------- validation */
  function validate() {
    var errors = [];
    function add(id, message) { errors.push({ id: id, message: message }); }

    if (!val('siteName')) add('siteName', 'Please enter the site/building name.');
    if (!isValidISODate(els.inspectionDate.value)) add('inspectionDate', 'Please select a valid inspection date.');
    if (!val('technicianName')) add('technicianName', 'Please enter the technician name.');
    if (!boxes.some(function (b) { return b.checked; })) {
      add('checklist', 'Please select at least one maintenance activity.');
    }

    TEXT_FIELDS.forEach(function (id) {
      if (errors.some(function (e) { return e.id === id; })) return;
      var bad = unsupportedChars(els[id].value);
      if (bad.length) {
        var label = document.querySelector('label[for="' + id + '"]').textContent.replace('*', '').trim();
        add(id, label + ': please use English letters - "' + bad.slice(0, 5).join(' ') +
          '" cannot be printed in the report.');
      }
    });
    return errors;
  }

  function clearErrors() {
    els.form.querySelectorAll('.field.is-invalid').forEach(function (f) { f.classList.remove('is-invalid'); });
    els.form.querySelectorAll('[aria-invalid]').forEach(function (f) { f.removeAttribute('aria-invalid'); });
    els.form.querySelectorAll('.field__error').forEach(function (p) { p.textContent = ''; });
    els.checklistCard.classList.remove('is-invalid');
    els.alert.hidden = true;
    els.alertList.textContent = '';
  }

  function renderErrors(errors, focusFirst) {
    clearErrors();
    if (!errors.length) return;

    errors.forEach(function (e) {
      var msg = $(e.id + '-error');
      if (msg) msg.textContent = e.message;
      if (e.id === 'checklist') {
        els.checklistCard.classList.add('is-invalid');
      } else if (els[e.id]) {
        els[e.id].closest('.field').classList.add('is-invalid');
        els[e.id].setAttribute('aria-invalid', 'true');
      }
      var li = document.createElement('li');
      li.textContent = e.message;
      els.alertList.appendChild(li);
    });
    els.alert.hidden = false;

    if (!focusFirst) return;
    var first = errors[0];
    var target = first.id === 'checklist' ? els.checklistCard : els[first.id];
    if (!target) return;
    if (els.extras.contains(target)) els.extras.open = true;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (first.id === 'checklist') boxes[0].focus({ preventScroll: true });
    else target.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------ PDF output */
  function collect() {
    return {
      siteName: val('siteName'),
      inspectionDate: els.inspectionDate.value,
      technicianName: val('technicianName'),
      serviceId: val('serviceId'),
      uinNumber: val('uinNumber'),
      timeIn: els.timeIn.value,
      timeOut: els.timeOut.value,
      remarks: val('remarks'),
      trial: radio('trial'),
      rectification: radio('rectification'),
      checked: boxes.map(function (b) { return b.checked; })
    };
  }

  function releasePdf() {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    pdfUrl = null;
    els.success.hidden = true;
    els.downloadLink.setAttribute('href', '#');
  }

  function triggerDownload(url, fileName) {
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 0);
  }

  function setBusy(busy) {
    els.generateBtn.disabled = busy;
    els.generateBtn.classList.toggle('is-busy', busy);
    els.generateLabel.textContent = busy ? 'GENERATING REPORT…' : 'GENERATE MAINTENANCE REPORT';
  }

  function generate() {
    attempted = true;
    var errors = validate();
    renderErrors(errors, true);
    if (errors.length) return;

    setBusy(true);
    /* give the browser a frame to paint the busy state */
    setTimeout(function () {
      try {
        var data = collect();
        var pdf = LMI.buildReport(data);
        var fileName = LMI.reportFileName(data);
        releasePdf();
        pdfUrl = URL.createObjectURL(pdf.output('blob'));

        els.downloadLink.href = pdfUrl;
        els.downloadLink.setAttribute('download', fileName);
        els.successFile.textContent = fileName;
        els.success.hidden = false;

        triggerDownload(pdfUrl, fileName);
        toast('Maintenance report generated successfully!');
        els.success.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (err) {
        if (global.console) console.error(err);
        renderErrors([{ id: 'pdf', message: 'The PDF could not be generated: ' + (err && err.message ? err.message : err) }], false);
      } finally {
        setBusy(false);
      }
    }, 30);
  }

  /* any edit makes an already generated PDF out of date */
  function onFormEdited() {
    if (pdfUrl) releasePdf();
    if (attempted) renderErrors(validate(), false);
  }

  /* ----------------------------------------------------------- reset */
  function hasEnteredData() {
    var textEntered = TEXT_FIELDS.concat(['timeIn', 'timeOut']).some(function (id) { return els[id].value.trim(); });
    return textEntered ||
      els.inspectionDate.value !== todayISO() ||
      boxes.some(function (b) { return b.checked; }) ||
      !!radio('trial') || !!radio('rectification');
  }

  function resetForm() {
    if (hasEnteredData() && !global.confirm('Clear all entered information and start a new inspection?')) return;
    els.form.reset();
    els.inspectionDate.value = todayISO();
    els.extras.open = false;
    attempted = false;
    clearErrors();
    releasePdf();
    updateProgress();
    global.scrollTo({ top: 0, behavior: 'smooth' });
    els.siteName.focus({ preventScroll: true });
    toast('Form cleared');
  }

  /* ---------------------------------------------------------- footer */
  function renderFooter() {
    var c = LMI.COMPANY;
    var root = els.footer;

    var brand = document.createElement('div');
    var name = document.createElement('strong');
    name.textContent = c.name;
    var services = document.createElement('span');
    services.textContent = c.services;
    brand.appendChild(name);
    brand.appendChild(services);

    var address = document.createElement('ul');
    var addr = document.createElement('li');
    addr.textContent = c.address;
    var mail = document.createElement('li');
    var mailLink = document.createElement('a');
    mailLink.href = 'mailto:' + c.email;
    mailLink.textContent = c.email;
    mail.appendChild(mailLink);
    address.appendChild(addr);
    address.appendChild(mail);

    var phones = document.createElement('ul');
    c.contacts.forEach(function (p) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = 'tel:+91' + p.phone.replace(/\D/g, '');
      a.textContent = p.phone;
      li.appendChild(document.createTextNode(p.name + ': '));
      li.appendChild(a);
      phones.appendChild(li);
    });

    root.appendChild(brand);
    root.appendChild(address);
    root.appendChild(phones);
  }

  /* ------------------------------------------------------------ init */
  function cache() {
    ['siteName', 'inspectionDate', 'technicianName', 'serviceId', 'uinNumber', 'timeIn', 'timeOut',
      'remarks', 'checklist', 'doneCount', 'totalCount', 'progressFill', 'selectAll', 'deselectAll',
      'generateBtn', 'resetBtn', 'downloadLink', 'toast', 'extras'].forEach(function (id) { els[id] = $(id); });
    els.form = $('inspectionForm');
    els.checklistCard = $('checklistCard');
    els.progress = document.querySelector('.progress');
    els.alert = $('formAlert');
    els.alertList = $('formAlertList');
    els.success = $('successPanel');
    els.successFile = $('successFile');
    els.generateLabel = els.generateBtn.querySelector('.btn__label');
    els.footer = $('companyFooter');
  }

  function wire() {
    els.form.addEventListener('submit', function (e) {
      e.preventDefault();
      generate();
    });

    els.form.addEventListener('input', onFormEdited);
    els.form.addEventListener('change', function (e) {
      if (e.target.classList.contains('check__input')) updateProgress();
      onFormEdited();
    });

    /* Enter in a single-line field moves on instead of submitting */
    els.form.addEventListener('keydown', function (e) {
      var t = e.target;
      if (e.key !== 'Enter' || t.tagName !== 'INPUT' || t.type === 'checkbox' || t.type === 'radio') return;
      e.preventDefault();
      var fields = Array.prototype.filter.call(
        els.form.querySelectorAll('input[type="text"], input[type="date"], input[type="time"], textarea'),
        function (f) { return f.offsetParent !== null; }
      );
      var next = fields[fields.indexOf(t) + 1];
      if (next) next.focus();
      else t.blur();
    });

    els.selectAll.addEventListener('click', function () { setAll(true); });
    els.deselectAll.addEventListener('click', function () { setAll(false); });
    els.resetBtn.addEventListener('click', resetForm);

    els.downloadLink.addEventListener('click', function (e) {
      if (!pdfUrl) e.preventDefault();
    });
  }

  function init() {
    cache();
    buildChecklist();
    renderFooter();
    wire();
    els.inspectionDate.value = todayISO();
    updateProgress();

    if (!(global.jspdf && global.jspdf.jsPDF) || typeof LMI.buildReport !== 'function') {
      els.generateBtn.disabled = true;
      renderErrors([{ id: 'pdf', message: 'The PDF generator did not load. Please check your connection and reload the page.' }], false);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
