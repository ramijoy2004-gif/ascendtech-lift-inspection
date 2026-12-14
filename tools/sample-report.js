/* Builds sample reports with the same code the web page uses, so the PDF
   layout can be checked without a browser.

     node tools/sample-report.js <output-folder>

   Writes:
     sample-filled.pdf    - values like the reference form, rows 13 + 17 unchecked
     sample-minimum.pdf   - only the required fields, one activity ticked
     sample-overflow.pdf  - long remarks and a 30-item checklist (pagination) */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(ROOT, 'samples'));
fs.mkdirSync(out, { recursive: true });

global.window = globalThis;
const { jsPDF } = require(path.join(ROOT, 'vendor', 'jspdf.umd.min.js'));
['src/data.js', 'src/logo-data.js', 'src/fonts-data.js', 'src/report.js'].forEach((f) => {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
});
const LMI = globalThis.LMI;

function write(name, data, deps) {
  const doc = LMI.buildReport(data, Object.assign({ jsPDF }, deps || {}));
  const file = path.join(out, name);
  fs.writeFileSync(file, Buffer.from(doc.output('arraybuffer')));
  console.log(name.padEnd(22), doc.getNumberOfPages(), 'page(s)', fs.statSync(file).size, 'bytes',
    '->', LMI.reportFileName(data));
}

const all = LMI.CHECKLIST.map(() => true);

write('sample-filled.pdf', {
  siteName: 'Jethi Baa Sadan',
  inspectionDate: '2026-11-21',
  technicianName: 'Keval Patel',
  serviceId: 'PM380721',
  uinNumber: 'TOJ18102402266',
  timeIn: '09:00',
  timeOut: '13:00',
  remarks: 'JD closed - PM380721',
  trial: 'Yes',
  rectification: 'Not Required',
  checked: all.map((v, i) => i !== 12 && i !== 16)
});

write('sample-minimum.pdf', {
  siteName: 'Shree Residency, Block B',
  inspectionDate: '2026-12-13',
  technicianName: 'C.A. Patel',
  checked: all.map((v, i) => i === 0)
});

const longList = LMI.CHECKLIST.concat(LMI.CHECKLIST.slice(0, 12));
write('sample-overflow.pdf', {
  siteName: 'A very long site name for testing - Gokuldham Apartment Tower C, Dediyasan Road',
  inspectionDate: '2026-12-13',
  technicianName: 'Keval Patel',
  remarks: 'Door operator belt shows wear and should be replaced at the next visit. '.repeat(5),
  trial: 'No',
  rectification: 'Required',
  checked: longList.map((v, i) => i % 3 !== 0)
}, { checklist: longList });
