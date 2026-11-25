import { useMemo, useState } from "react";
import EmployeeCardSimple from "../ui/EmployeeCardSimple";
import EmployeeDetail from "../ui/EmployeeDetail";
import type { Analysis, EmployeeResult } from "../../types";

type SortKey = "grado" | "nombre" | "dni" | "id";
const SORT_LABELS: Record<SortKey, string> = { grado: "Grado de presentismo", nombre: "Nombre", dni: "DNI", id: "N.º de empleado" };

type Props = { analysis: Analysis; busy: boolean; error: string | null; onBack: () => void; onFinish: () => void };

export default function ReviewStep({ analysis, busy, error, onBack, onFinish }: Props) {
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<EmployeeResult | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>("grado");
  // Por defecto: el mejor grado primero. Para nombre, DNI y n.º de empleado: de menor a mayor / A-Z.
  const [desc, setDesc] = useState(true);

  const changeSort = (k: SortKey) => {
    setSortBy(k);
    setDesc(k === "grado");
  };

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const filtered = t
      ? analysis.employees.filter((e) => e.name.toLowerCase().includes(t) || String(e.id) === t || String(e.dni ?? "").includes(t))
      : [...analysis.employees];
    const dir = desc ? -1 : 1;
    const cmp = (a: EmployeeResult, b: EmployeeResult) => {
      switch (sortBy) {
        case "grado":
          return a.gradeLevel - b.gradeLevel;
        case "nombre":
          return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
        case "dni":
          return (a.dni ?? Infinity) - (b.dni ?? Infinity); // sin DNI al final
        default:
          return a.id - b.id;
      }
    };
    return filtered.sort((a, b) => {
      // sin DNI siempre al final, sin importar el sentido
      if (sortBy === "dni" && (a.dni === null) !== (b.dni === null)) return a.dni === null ? 1 : -1;
      return dir * cmp(a, b) || a.id - b.id;
    });
  }, [analysis.employees, q, sortBy, desc]);

  return (
    <>
      <p className="wiz-text">Último vistazo</p>
      <div className="d-flex justify-content-between align-items-center mb-3 gap-3">
        <span className="d-flex align-items-center gap-2 ctz-muted">
          Ordenar por:
          <select className="form-select" style={{ width: 220 }} value={sortBy} onChange={(e) => changeSort(e.target.value as SortKey)} aria-label="Ordenar por">
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-soft" onClick={() => setDesc((d) => !d)} title={desc ? "Descendente" : "Ascendente"} aria-label="Invertir el orden">
            <i className={`bi ${desc ? "bi-sort-down" : "bi-sort-up"}`}></i>
          </button>
        </span>
        <input className="form-control searchBar" style={{ maxWidth: 420 }} placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row row-cols-1 row-cols-lg-2 row-cols-xl-3 g-3">
        {list.map((e) => (
          <EmployeeCardSimple key={e.id} employee={e} onDetails={() => setDetail(e)} />
        ))}
      </div>
      {list.length === 0 && <p className="ctz-muted text-center mt-4">No hay empleados que coincidan.</p>}
      {error && <p className="ctz-error text-center mt-3">{error}</p>}
      <div className="wiz-actions">
        <button className="btn button-transluce" onClick={onBack}>
          &lt; Volver
        </button>
        <button className="btn button-orange" onClick={onFinish} disabled={busy}>
          {busy ? "Guardando…" : "Finalizar >"}
        </button>
      </div>
      {detail && <EmployeeDetail employee={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
