import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";

interface DateTimePickerProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  mode?: "datetime" | "date";
  required?: boolean;
  min?: string;
  placeholder?: string;
  quickPresets?: Array<{ label: string; offsetMinutes: number }>;
}

const WEEKDAYS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatLocalDateTimeValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatLocalDateValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseValue(value: string, mode: "datetime" | "date"): Date | null {
  if (!value) return null;
  const parsed = mode === "date" ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function DateTimePicker({
  label,
  name,
  value,
  onChange,
  mode = "datetime",
  required = false,
  min,
  placeholder,
  quickPresets,
}: DateTimePickerProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = useMemo(() => parseValue(value, mode), [value, mode]);
  const minDate = useMemo(() => (min ? parseValue(min, mode) : null), [min, mode]);
  const today = useMemo(() => new Date(), []);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => (selected ?? today).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (selected ?? today).getMonth());

  useEffect(() => {
    if (!selected) return;
    setViewYear(selected.getFullYear());
    setViewMonth(selected.getMonth());
  }, [selected?.getFullYear(), selected?.getMonth()]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<Date | null> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) cells.push(new Date(viewYear, viewMonth, day));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const selectedHours = selected ? selected.getHours() : today.getHours();
  const selectedMinutes = selected ? selected.getMinutes() : Math.floor(today.getMinutes() / 5) * 5;

  function commitDate(next: Date) {
    onChange(mode === "date" ? formatLocalDateValue(next) : formatLocalDateTimeValue(next));
  }

  function pickDay(day: Date) {
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), selectedHours, selectedMinutes, 0, 0);
    commitDate(next);
    if (mode === "date") setOpen(false);
  }

  function updateTime(hours: number, minutes: number) {
    const base = selected ?? new Date();
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes, 0, 0);
    commitDate(next);
  }

  function applyPreset(offsetMinutes: number) {
    const base = minDate && offsetMinutes > 0 && minDate.getTime() > Date.now() ? new Date(minDate.getTime()) : new Date();
    const target = new Date(base.getTime() + offsetMinutes * 60_000);
    target.setSeconds(0, 0);
    const roundedMin = Math.round(target.getMinutes() / 5) * 5;
    target.setMinutes(roundedMin);
    commitDate(target);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
  }

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  const displayText = selected
    ? mode === "date"
      ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(selected)
      : `${new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(selected)} · ${pad2(selected.getHours())}:${pad2(selected.getMinutes())}`
    : placeholder ?? (mode === "date" ? "Elegir fecha" : "Elegir fecha y hora");

  const defaultPresets =
    quickPresets ??
    (mode === "datetime"
      ? [
          { label: "Ahora", offsetMinutes: 0 },
          { label: "+1 h", offsetMinutes: 60 },
          { label: "+4 h", offsetMinutes: 240 },
          { label: "Mañana", offsetMinutes: 24 * 60 },
        ]
      : []);

  const minDayStart = minDate ? new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate()).getTime() : null;

  return (
    <div ref={rootRef} className={`memento-picker field ${open ? "is-open" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <input type="hidden" name={name} value={value} required={required} />
      <button
        id={id}
        type="button"
        className={`memento-picker-trigger ${!selected ? "is-empty" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="calendar" />
        <span>{displayText}</span>
        <Icon name={open ? "chevron-up" : "chevron-down"} className="memento-picker-caret" />
      </button>

      {open && (
        <div className="memento-picker-popover" role="dialog" aria-label={label}>
          {defaultPresets.length > 0 && (
            <div className="memento-picker-presets">
              {defaultPresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="memento-picker-preset"
                  onClick={() => applyPreset(preset.offsetMinutes)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          <div className="memento-picker-head">
            <button type="button" className="memento-picker-nav" aria-label="Mes anterior" onClick={() => shiftMonth(-1)}>
              <Icon name="chevron-left" />
            </button>
            <strong>
              {MONTHS[viewMonth]} {viewYear}
            </strong>
            <button type="button" className="memento-picker-nav" aria-label="Mes siguiente" onClick={() => shiftMonth(1)}>
              <Icon name="chevron-right" />
            </button>
          </div>

          <div className="memento-picker-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="memento-picker-grid">
            {calendarCells.map((cell, index) => {
              if (!cell) return <span key={`empty-${index}`} className="memento-picker-empty" />;
              const isSelected = Boolean(selected && sameDay(cell, selected));
              const isToday = sameDay(cell, today);
              const isDisabled = minDayStart !== null && cell.getTime() < minDayStart;
              return (
                <button
                  key={cell.toISOString()}
                  type="button"
                  disabled={isDisabled}
                  className={`memento-picker-day ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => pickDay(cell)}
                >
                  {cell.getDate()}
                </button>
              );
            })}
          </div>

          {mode === "datetime" ? (
            <div className="memento-picker-time">
              <div className="memento-picker-time-controls">
                <span>Hora</span>
                <div className="memento-picker-time-selects">
                  <select
                    aria-label="Hora"
                    value={selectedHours}
                    onChange={(event) => updateTime(Number(event.target.value), selectedMinutes)}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {pad2(h)}
                      </option>
                    ))}
                  </select>
                  <b>:</b>
                  <select
                    aria-label="Minutos"
                    value={selectedMinutes - (selectedMinutes % 5)}
                    onChange={(event) => updateTime(selectedHours, Number(event.target.value))}
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx * 5).map((m) => (
                      <option key={m} value={m}>
                        {pad2(m)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="button" className="memento-picker-done" onClick={() => setOpen(false)}>
                Listo
              </button>
            </div>
          ) : (
            <div className="memento-picker-footer">
              {value && (
                <button type="button" className="memento-picker-clear" onClick={() => { onChange(""); setOpen(false); }}>
                  Limpiar fecha
                </button>
              )}
              <button type="button" className="memento-picker-done" onClick={() => setOpen(false)}>
                Listo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
