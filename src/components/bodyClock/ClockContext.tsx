/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { call } from "../../api";
import type { Analysis, ManualMark, ParsedClock, Summary } from "../../types";
import type { Patch } from "./AlertsStep";

export type Inputs = { holidays: string[]; manual: ManualMark[]; dismissed: string[]; ignored: string[] };
type Result = { summary: Summary; html: string; backup: string | null };
type Step = 1 | 2 | 3 | 4 | 5;

const EMPTY: Inputs = { holidays: [], manual: [], dismissed: [], ignored: [] };

function useClockState() {
  const [step, setStep] = useState<Step>(1);
  const [parsed, setParsed] = useState<ParsedClock | null>(null);
  const [inputs, setInputs] = useState<Inputs>(EMPTY);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const msg = (e: unknown) => (e instanceof Error ? e.message : "Error inesperado.");

  const analyze = useCallback(
    async (next: Inputs, p: ParsedClock | null = parsed): Promise<boolean> => {
      if (!p) return false;
      setBusy(true);
      setError(null);
      try {
        const a = await call<Analysis>("clock:analyze", {
          monthKey: p.monthKey,
          records: p.records,
          holidays: next.holidays,
          manual: next.manual,
          dismissed: next.dismissed,
          ignoredMarks: next.ignored,
        });
        setInputs(next);
        setAnalysis(a);
        return true;
      } catch (e) {
        setError(msg(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [parsed],
  );

  const reset = useCallback(() => {
    setStep(1);
    setParsed(null);
    setAnalysis(null);
    setResult(null);
    setError(null);
    setInputs(EMPTY);
  }, []);

  const loadFile = useCallback((p: ParsedClock) => {
    setParsed(p);
    setInputs(EMPTY);
    setAnalysis(null);
    setError(null);
    setStep(2);
  }, []);

  const toggleHoliday = useCallback(
    (date: string) =>
      setInputs((p) => ({ ...p, holidays: p.holidays.includes(date) ? p.holidays.filter((d) => d !== date) : [...p.holidays, date] })),
    [],
  );

  const applyPatch = (patch: Patch) =>
    analyze({
      ...inputs,
      manual: patch.manual ?? inputs.manual,
      dismissed: patch.dismissed ?? inputs.dismissed,
      ignored: patch.ignored ?? inputs.ignored,
    });

  const finish = async () => {
    if (!parsed) return;
    setBusy(true);
    setError(null);
    try {
      const r = await call<Result>("clock:finalize", {
        monthKey: parsed.monthKey,
        records: parsed.records,
        holidays: inputs.holidays,
        manual: inputs.manual,
        dismissed: inputs.dismissed,
        ignoredMarks: inputs.ignored,
      });
      setResult(r);
      setStep(5);
    } catch (e) {
      setError(msg(e));
    } finally {
      setBusy(false);
    }
  };

  return { step, setStep, parsed, inputs, analysis, result, busy, error, analyze, reset, loadFile, toggleHoliday, applyPatch, finish };
}

type ClockState = ReturnType<typeof useClockState>;
const Ctx = createContext<ClockState | null>(null);

/**
 * Guarda el progreso del procesador del reloj. Vive por encima de las pantallas,
 * así que al cambiar de pestaña (Historial, Empleados…) y volver, todo sigue igual.
 * Se pierde al cerrar sesión o al cerrar la aplicación.
 */
export function ClockProvider({ children }: { children: ReactNode }) {
  const state = useClockState();
  const value = useMemo(() => state, [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useClock() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useClock fuera de ClockProvider");
  return c;
}
