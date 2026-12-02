/** Perfil de trabalho: onde a pessoa está hoje, em qual empresa e a escala. */
export type WorkWhere = "escritorio" | "home" | "cliente";
export interface WorkInfo {
  where: WorkWhere;
  /** empresa onde está (quando está em cliente) */
  company?: string;
  /** cargo / função */
  role?: string;
  /** dias da escala (0 = dom … 6 = sáb) */
  days: number[];
  from?: string;
  to?: string;
}

export const WHERE_LABELS: Record<WorkWhere, string> = {
  escritorio: "🏢 No escritório",
  home: "🏠 Home office",
  cliente: "🤝 Na empresa cliente",
};
/** Empresas atendidas pela Movtec (a pessoa escolhe onde está). */
export const COMPANIES = ["Options", "Brava", "Expan", "Fortebens", "Solargrid", "Santa Barbara STG", "Mikro Market", "Monteiro Lobato"];
export const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validWork(x: unknown): WorkInfo | undefined {
  const w = x as WorkInfo | undefined;
  if (!w || typeof w !== "object") return undefined;
  const where: WorkWhere = w.where === "home" || w.where === "cliente" ? w.where : "escritorio";
  const days = Array.isArray(w.days) ? [...new Set(w.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  const clean = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
  return {
    where, days,
    company: clean(w.company, 30), role: clean(w.role, 30),
    from: typeof w.from === "string" && TIME.test(w.from) ? w.from : undefined,
    to: typeof w.to === "string" && TIME.test(w.to) ? w.to : undefined,
  };
}

/** "Seg–Sex · 08:00–17:00" */
export function formatShift(w: WorkInfo): string {
  const d = w.days;
  const parts: string[] = [];
  for (let i = 0; i < d.length; ) {
    let j = i;
    while (j + 1 < d.length && d[j + 1] === d[j] + 1) j++;
    parts.push(j - i >= 2 ? `${DAY_LABELS[d[i]]}–${DAY_LABELS[d[j]]}` : d.slice(i, j + 1).map((x) => DAY_LABELS[x]).join(", "));
    i = j + 1;
  }
  const hours = w.from && w.to ? `${w.from}–${w.to}` : w.from ? `a partir de ${w.from}` : "";
  return [parts.join(", "), hours].filter(Boolean).join(" · ");
}

/** Está dentro da escala agora? undefined = escala não informada. */
export function onShiftNow(w: WorkInfo | undefined, now = new Date()): boolean | undefined {
  if (!w || !w.days.length) return undefined;
  if (!w.days.includes(now.getDay())) return false;
  if (!w.from || !w.to) return true;
  const m = now.getHours() * 60 + now.getMinutes();
  const t = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
  return m >= t(w.from) && m < t(w.to);
}
