// Planilla mensual (HTML). El mismo HTML se usa para la vista previa y para generar el PDF.

function fmtNum(n, dec, blankZero) {
  n = Number(n) || 0;
  if (blankZero && n === 0) return "";
  const [i, d] = Math.abs(n).toFixed(dec).split(".");
  const withDots = i.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (n < 0 ? "-" : "") + withDots + (d ? "," + d : "");
}
const fmtHours = (n, blankZero) => {
  n = Number(n) || 0;
  if (blankZero && n === 0) return "";
  return Number.isInteger(n) ? String(n) : fmtNum(n, 1);
};
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function buildPlanillaHtml(summary) {
  const rows = summary.employees
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((e, i) => {
      const p = e.planilla;
      return `<tr>
  <td class="c">${i + 1}</td>
  <td class="c">${p.id}</td>
  <td class="n">${esc(p.name.toUpperCase())}</td>
  <td class="r">${fmtHours(p.hs)}</td>
  <td class="c">${fmtHours(p.comp)}</td>
  <td class="c">${fmtHours(p.fer, true)}</td>
  <td class="r">${p.enf ? fmtNum(p.enf, 1) : ""}</td>
  <td class="r">${fmtHours(p.art, true)}</td>
  <td class="r">${fmtHours(p.lic, true)}</td>
  <td class="r">${fmtHours(p.otro, true)}</td>
  <td class="r">${fmtNum(p.total, 2)}</td>
  <td class="r">${fmtNum(p.bonus, 2)}</td>
  <td class="r"></td>
</tr>`;
    })
    .join("\n");

  // A4 vertical (210 x 297 mm). Letra legible: si no entra en una hoja, sigue en la siguiente
  // y el encabezado (título y nombres de columnas) se repite en cada página.
  // Anchos de columna en mm; suman 194 mm = 210 mm menos 8 mm de margen a cada lado.
  const widths = [8, 9, 53, 13, 11, 12, 10, 9, 8, 9, 15, 20, 17];
  const cols = widths.map((w) => `<col style="width:${w}mm">`).join("");

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(summary.title)}</title>
<style>
  @page { size: 210mm 297mm; margin: 10mm 8mm 15mm 8mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; }
  table { border-collapse: collapse; width: 194mm; table-layout: fixed; font-size: 12px; }
  th, td { border: 1px solid #000; padding: 0 4px; height: 6.4mm; line-height: 1.1; white-space: nowrap; overflow: hidden; }
  th { font-weight: 700; font-size: 10.5px; text-align: center; background: #fff; }
  th.title { border: 0; height: auto; padding: 0 0 3mm; font-size: 17px; text-decoration: underline; letter-spacing: .3px; background: #fff; }
  td.c { text-align: center; } td.r { text-align: right; } td.n { text-align: left; white-space: normal; word-break: break-word; }
  thead { display: table-header-group; } tr { page-break-inside: avoid; break-inside: avoid; }
</style></head>
<body>
<table>
<colgroup>${cols}</colgroup>
<thead>
<tr><th class="title" colspan="13">${esc(summary.title)}</th></tr>
<tr>
  <th></th><th></th><th>NOMBRE Y APELLIDO</th>
  <th>Hs</th><th>Comp</th><th>Hs.Fer.</th><th>Enf</th><th>ART</th><th>Lic</th><th>Otro</th><th>Total</th><th>Present</th><th>Desc.</th>
</tr></thead>
<tbody>
${rows}
</tbody></table>
</body></html>`;
}

module.exports = { buildPlanillaHtml, fmtNum, fmtHours };
