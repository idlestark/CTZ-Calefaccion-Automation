import "./clock.css";
import { useEffect, useRef } from "react";
import StepIndicator from "./StepIndicator";
import UploadStep from "./UploadStep";
import CalendarStep from "./CalendarStep";
import AlertsStep from "./AlertsStep";
import ReviewStep from "./ReviewStep";
import PreviewStep from "./PreviewStep";
import { useClock } from "./ClockContext";

/** Procesador del reloj: 1 cargar CSV, 2 seleccionar días no laborales, 3 alertas, 4 último vistazo, 5 vista previa del PDF. */
export default function Clock() {
  const c = useClock();
  const { step, parsed, inputs, analysis, result, busy, error } = c;

  // Al volver a esta pestaña con un proceso empezado, se recalcula: pudo haberse cargado una
  // justificación o un empleado en otra sección mientras tanto.
  const refreshed = useRef(false);
  useEffect(() => {
    if (refreshed.current) return;
    refreshed.current = true;
    if ((step === 3 || step === 4) && parsed) c.analyze(inputs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      {step < 5 && <StepIndicator step={step as 1 | 2 | 3 | 4} />}

      {step === 1 && <UploadStep onParsed={c.loadFile} />}

      {step === 2 && parsed && (
        <CalendarStep
          parsed={parsed}
          holidays={inputs.holidays}
          onToggle={c.toggleHoliday}
          onBack={c.reset}
          busy={busy}
          error={error}
          onNext={async () => {
            if (await c.analyze(inputs)) c.setStep(3);
          }}
        />
      )}

      {step === 3 && analysis && (
        <AlertsStep
          analysis={analysis}
          manual={inputs.manual}
          dismissed={inputs.dismissed}
          ignored={inputs.ignored}
          busy={busy}
          error={error}
          onApply={c.applyPatch}
          onRefresh={() => c.analyze(inputs)}
          onBack={() => c.setStep(2)}
          onNext={() => c.setStep(4)}
        />
      )}

      {step === 4 && analysis && <ReviewStep analysis={analysis} busy={busy} error={error} onBack={() => c.setStep(3)} onFinish={c.finish} />}

      {step === 5 && result && parsed && <PreviewStep html={result.html} monthKey={parsed.monthKey} backup={result.backup} onClose={c.reset} />}
    </div>
  );
}
