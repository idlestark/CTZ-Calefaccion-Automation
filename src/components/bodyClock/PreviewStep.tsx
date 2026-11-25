import { useEffect, useState } from "react";
import PdfViewer from "../ui/PdfViewer";
import { local } from "../../api";

type Props = { html: string; monthKey: string; backup: string | null; onClose: () => void };

export default function PreviewStep({ html, monthKey, backup, onClose }: Props) {
  const [pdf, setPdf] = useState<{ path: string; data: Uint8Array } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Se genera el PDF real (A4) y se muestra tal cual se va a imprimir
  useEffect(() => {
    let alive = true;
    local()
      .savePdf(html, `Planilla ${monthKey}.pdf`)
      .then((r) => alive && setPdf(r))
      .catch(() => alive && setError("No se pudo generar el PDF."));
    return () => {
      alive = false;
    };
  }, [html, monthKey]);

  const open = async () => {
    if (!pdf) return;
    const err = await local().openPath(pdf.path);
    if (err) setError("No se pudo abrir el archivo.");
  };

  return (
    <>
      <p className="wiz-text mt-4">Vista previa del resumen mensual</p>
      {pdf ? <PdfViewer data={pdf.data} height={560} /> : <div className="ctz-muted text-center py-5">{error ?? "Generando la vista previa…"}</div>}
      <p className="ctz-muted text-center mt-3 mb-0">
        El resumen quedó guardado en el Historial.
        {backup && <> Se creó una copia de seguridad en la PC principal: <span style={{ wordBreak: "break-all" }}>{backup}</span></>}
      </p>
      {pdf && <p className="ctz-muted text-center mb-0" style={{ wordBreak: "break-all" }}>PDF guardado en: {pdf.path}</p>}
      {error && pdf && <p className="ctz-error text-center mt-2">{error}</p>}
      <div className="wiz-actions">
        <button className="btn button-transluce" onClick={onClose}>
          Cerrar
        </button>
        <button className="btn button-orange" onClick={open} disabled={!pdf}>
          Abrir archivo
        </button>
      </div>
    </>
  );
}
