export const typeColors: Record<string, string> = {
  writing: "#38BDF8",
  essay: "#22F2A3",
  fiction: "#A78BFA",
  math: "#FB923C",
  art: "#F472B6",
  business: "#A3E635",
  coding: "#818CF8",
  science: "#2DD4BF",
  mixed: "#94A3B8",
};

export function daysLeft(deadline: string): number {
  const end = new Date(`${deadline}T23:59:59`);
  return Math.ceil((end.getTime() - Date.now()) / 86_400_000);
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(s: string): string {
  const [y, m, d] = s.split("-").map(Number);
  return `${d} ${MON[m - 1]} ${y}`;
}

export type Competition = {
  _id: string;
  name: string;
  organizer: string;
  type: string;
  officialUrl: string;
  status?: string;
  yearly?: boolean;
  info?: string;
  checkOn?: string;
  deadline?: string;
  deadlineTime?: string;
  deadlineTimezone?: string;
  resultDate?: string;
  timeline?: { date: string; label: string }[];
  minAge?: number;
  maxAge?: number;
  ageCountedOn?: string;
  minGrade?: number;
  maxGrade?: number;
  level?: string;
  notes?: string[];
  cost?: string;
  prize?: string;
  checked?: { dates: boolean; eligibility: boolean; theme: boolean; cost: boolean };
  lastChecked: string;
};

export const isVerified = (c: Competition) =>
  !!c.checked && Object.values(c.checked).every(Boolean);

export const getToken = () => localStorage.getItem("token") ?? "";
export const setToken = (t: string) => localStorage.setItem("token", t);
export const clearToken = () => localStorage.removeItem("token");
export type Birth = { year: number; month: number };

export function ageOn(b: Birth, dateStr: string): number {
  const [y, m] = dateStr.split("-").map(Number);
  return y - b.year - (m < b.month ? 1 : 0);
}

export function ageStatus(c: Competition, b: Birth | null): "fits" | "no" | "" {
  if (!b || (c.minAge == null && c.maxAge == null)) return "";
  const on = c.ageCountedOn ?? c.deadline;
  if (!on) return "";
  const a = ageOn(b, on);
  if ((c.minAge != null && a < c.minAge) || (c.maxAge != null && a > c.maxAge)) return "no";
  return "fits";
}
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const CLASSES: [string, number][] = [
  ["JSS1", 7], ["JSS2", 8], ["JSS3", 9], ["SS1", 10], ["SS2", 11], ["SS3", 12],
];

export const STATES = "Abia,Adamawa,Akwa Ibom,Anambra,Bauchi,Bayelsa,Benue,Borno,Cross River,Delta,Ebonyi,Edo,Ekiti,Enugu,FCT,Gombe,Imo,Jigawa,Kaduna,Kano,Katsina,Kebbi,Kogi,Kwara,Lagos,Nasarawa,Niger,Ogun,Ondo,Osun,Oyo,Plateau,Rivers,Sokoto,Taraba,Yobe,Zamfara".split(",");

export function getViewed(): string[] {
  try {
    const raw = localStorage.getItem("viewed");
    const a: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function addViewed(id: string): void {
  try {
    const next = [id, ...getViewed().filter((x) => x !== id)].slice(0, 30);
    localStorage.setItem("viewed", JSON.stringify(next));
  } catch {
    /* private mode: skip */
  }
}

export function clearViewed(): void {
  try {
    localStorage.removeItem("viewed");
  } catch {
    /* private mode: skip */
  }
}
export function classFits(c: Competition, grade: number): boolean {
  if (c.level === "university") return false;
  if (c.minGrade != null && grade < c.minGrade) return false;
  if (c.maxGrade != null && grade > c.maxGrade) return false;
  return true;
}