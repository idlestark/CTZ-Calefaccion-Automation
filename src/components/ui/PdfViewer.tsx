import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
// El "worker" de pdf.js se carga desde un Blob: funciona igual desde archivos locales (file://) y sin internet.
import workerCode from "pdfjs-dist/build/pdf.worker.min.mjs?raw";

let workerReady = false;
function initWorker() {
  if (workerReady) return;
  pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));
  workerReady = true;
}

const CSS_PER_PT = 96 / 72; // 100 % = tamaño real en pantalla
const MIN_ZOOM = 50;
const MAX_ZOOM = 400;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z)));

type Props = { data: Uint8Array; height?: number };

/** Visor de PDF dentro de la app: páginas continuas, zoom (botones o Ctrl + rueda), ir a una página. */
export default function PdfViewer({ data, height = 600 }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const pageEls = useRef<(HTMLDivElement | null)[]>([]);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const tasks = useRef<RenderTask[]>([]);
  const keepRatio = useRef<number | null>(null);

  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState<PDFPageProxy[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100); // en %
  const [fit, setFit] = useState<"width" | "page" | null>("width");
  const [current, setCurrent] = useState(1);
  const [typed, setTyped] = useState("1");

  // ---- cargar el documento
  useEffect(() => {
    initWorker();
    let cancelled = false;
    const task = pdfjs.getDocument({ data: data.slice() });
    task.promise
      .then(async (d) => {
        const list: PDFPageProxy[] = [];
        for (let i = 1; i <= d.numPages; i++) list.push(await d.getPage(i));
        if (cancelled) return;
        setDoc(d);
        setPages(list);
        setError(null);
      })
      .catch(() => !cancelled && setError("No se pudo mostrar el PDF."));
    return () => {
      cancelled = true;
      task.destroy();
    };
  }, [data]);

  // ---- ajustar al ancho / a la página
  const applyFit = useCallback(() => {
    const el = scroller.current;
    if (!el || !pages.length || !fit) return;
    const base = pages[0].getViewport({ scale: 1 });
    const availW = el.clientWidth - 40;
    const availH = el.clientHeight - 32;
    const scale = fit === "width" ? availW / base.width : Math.min(availW / base.width, availH / base.height);
    setZoom(clampZoom((scale / CSS_PER_PT) * 100));
  }, [fit, pages]);

  useEffect(() => {
    applyFit();
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => applyFit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [applyFit]);

  // ---- dibujar las páginas cuando cambia el zoom
  const scale = (zoom / 100) * CSS_PER_PT;
  useEffect(() => {
    if (!doc) return;
    tasks.current.forEach((t) => t.cancel());
    tasks.current = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pages.forEach((page, i) => {
      const canvas = canvases.current[i];
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const viewport = page.getViewport({ scale: scale * dpr });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const t = page.render({ canvasContext: ctx, viewport, canvas });
      tasks.current.push(t);
      t.promise.catch(() => {
        /* render cancelado por un nuevo zoom */
      });
    });
    return () => tasks.current.forEach((t) => t.cancel());
  }, [doc, pages, scale]);

  // ---- mantener la posición de lectura al cambiar el zoom
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && keepRatio.current !== null) {
      el.scrollTop = keepRatio.current * el.scrollHeight;
      keepRatio.current = null;
    }
  }, [zoom]);

  const changeZoom = useCallback((z: number) => {
    const el = scroller.current;
    if (el && el.scrollHeight > 0) keepRatio.current = el.scrollTop / el.scrollHeight;
    setFit(null);
    setZoom(clampZoom(z));
  }, []);

  // Ctrl + rueda = zoom (hay que registrarlo sin "passive" para poder frenar el zoom de la ventana)
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      changeZoom(zoom + (e.deltaY < 0 ? 10 : -10));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoom, changeZoom]);

  // ---- página actual según el desplazamiento
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const mark = el.scrollTop + el.clientHeight / 3;
    let n = 1;
    pageEls.current.forEach((p, i) => {
      if (p && p.offsetTop <= mark) n = i + 1;
    });
    if (n !== current) {
      setCurrent(n);
      setTyped(String(n));
    }
  };

  const goTo = (n: number) => {
    const target = Math.min(pages.length, Math.max(1, n));
    const p = pageEls.current[target - 1];
    scroller.current?.scrollTo({ top: (p?.offsetTop ?? 0) - 12, behavior: "smooth" });
    setCurrent(target);
    setTyped(String(target));
  };

  return (
    <div className="pdf-viewer" style={{ height }}>
      <div className="pdf-toolbar">
        <div className="pdf-group">
          <button type="button" title="Página anterior" onClick={() => goTo(current - 1)} disabled={current <= 1}>
            <i className="bi bi-chevron-up"></i>
          </button>
          <button type="button" title="Página siguiente" onClick={() => goTo(current + 1)} disabled={current >= pages.length}>
            <i className="bi bi-chevron-down"></i>
          </button>
          <input
            aria-label="Número de página"
            value={typed}
            inputMode="numeric"
            onChange={(e) => setTyped(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && goTo(Number(typed) || 1)}
            onBlur={() => setTyped(String(current))}
          />
          <span>/ {pages.length || "–"}</span>
        </div>
        <div className="pdf-group">
          <button type="button" title="Alejar" onClick={() => changeZoom(zoom - 25)} disabled={zoom <= MIN_ZOOM}>
            <i className="bi bi-dash-lg"></i>
          </button>
          <span className="pdf-zoom">{zoom}%</span>
          <button type="button" title="Acercar" onClick={() => changeZoom(zoom + 25)} disabled={zoom >= MAX_ZOOM}>
            <i className="bi bi-plus-lg"></i>
          </button>
          <button type="button" title="Ajustar al ancho" className={fit === "width" ? "on" : ""} onClick={() => setFit("width")}>
            <i className="bi bi-arrows-expand-vertical" style={{ transform: "rotate(90deg)", display: "inline-block" }}></i>
          </button>
          <button type="button" title="Ver la página completa" className={fit === "page" ? "on" : ""} onClick={() => setFit("page")}>
            <i className="bi bi-file-earmark"></i>
          </button>
        </div>
      </div>

      <div className="pdf-scroll" ref={scroller} onScroll={onScroll} tabIndex={0}>
        {error && <p className="ctz-error text-center m-4">{error}</p>}
        {!error && !pages.length && <p className="ctz-muted text-center m-4">Generando la vista previa…</p>}
        {pages.map((page, i) => {
          const vp = page.getViewport({ scale });
          return (
            <div key={i} ref={(el) => { pageEls.current[i] = el; }} className="pdf-page" style={{ width: vp.width, height: vp.height }}>
              <canvas ref={(el) => { canvases.current[i] = el; }} style={{ width: vp.width, height: vp.height }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
