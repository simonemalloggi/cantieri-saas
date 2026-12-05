import {
  LayoutDashboard, HardHat, ClipboardCheck, CalendarDays, Users, Truck, Boxes, FileText, BellRing, BarChart3, Settings,
} from "lucide-react";

export const OFFICE_NAV = [
  { href: "/app", label: "Cruscotto", icon: LayoutDashboard, exact: true },
  { href: "/app/cantieri", label: "Cantieri", icon: HardHat },
  { href: "/app/validazioni", label: "Da validare", icon: ClipboardCheck, badgeKey: "pending" as const },
  { href: "/app/planning", label: "Planning", icon: CalendarDays },
  { href: "/app/personale", label: "Personale", icon: Users },
  { href: "/app/mezzi", label: "Mezzi", icon: Truck },
  { href: "/app/anagrafiche", label: "Fornitori e materiali", icon: Boxes },
  { href: "/app/documenti", label: "Documenti e fatture", icon: FileText },
  { href: "/app/scadenze", label: "Scadenze", icon: BellRing, badgeKey: "deadlines" as const },
  { href: "/app/report", label: "Report ed export", icon: BarChart3 },
  { href: "/app/impostazioni", label: "Impostazioni", icon: Settings },
];
