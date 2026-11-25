import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./history.css";
import PdfViewer from "../ui/PdfViewer";
import { call, local } from "../../api";
import { monthLabel } from "../../format";

export default function MonthView() {
  const { month = "" } = useParams();
  const navigate = useNavigate();
  const [pdf, setPdf] = useState<{ path: string; data: Uint8Array } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await call<{ html: string }>("history:get", { month });
        const f = await local().savePdf(r.html, `Planilla ${month}.pdf`);
        if (alive) setPdf(f);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "No se pudo cargar el mes.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [month]);

  const open = async () => {
    if (!pdf) return;
    const err = await local().openPath(pdf.path);
    if (err) setError("No se pudo abrir el archivo.");
  };

  return (
    <div className="history">
      <h1 className="ctz-title">Historial</h1>
      <div className="w-100" style={{ maxWidth: 1050 }}>
        <div className="ctz-heading-orange">{/^\d{4}-\d{2}$/.test(month) ? monthLabel(month) : month}</div>
        {error && <p className="ctz-error">{error}</p>}
        {pdf ? <PdfViewer data={pdf.data} height={580} /> : !error && <p className="ctz-muted text-center py-5">Generando la vista previa…</p>}
        <div className="d-flex justify-content-center gap-3 mt-4">
          <button className="btn button-transluce px-4" onClick={() => navigate("/historial")}>
            &lt; Volver
          </button>
          <button className="btn button-orange px-4" onClick={open} disabled={!pdf}>
            Abrir archivo
          </button>
        </div>
      </div>
    </div>
  );
}
