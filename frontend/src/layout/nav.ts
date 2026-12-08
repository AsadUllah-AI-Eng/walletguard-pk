import {
  ArrowLeftRight,
  Blocks,
  ChartSpline,
  FlaskConical,
  History,
  Info,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** One line shown under the title on placeholder pages and in "How it works". */
  summary: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: "/", label: "Overview", icon: LayoutDashboard, summary: "Headline results and how the system fits together." },
  {
    path: "/simulator",
    label: "Transfer Simulator",
    icon: ArrowLeftRight,
    summary: "Score a single transfer with the Random Forest and see the contract's decision.",
  },
  {
    path: "/contract-lab",
    label: "Smart-Contract Lab",
    icon: FlaskConical,
    summary: "Move the hold thresholds and compare the rules over the full test period.",
  },
  {
    path: "/explorer",
    label: "Blockchain Explorer",
    icon: Blocks,
    summary: "Browse the shared fraud registry block by block and verify the hash chain.",
  },
  {
    path: "/replay",
    label: "Test-Period Replay",
    icon: History,
    summary: "Replay the hour-by-hour simulation of holds and registry growth.",
  },
  {
    path: "/performance",
    label: "Model Performance",
    icon: ChartSpline,
    summary: "Random Forest against the Logistic Regression baseline: curves and metrics.",
  },
  { path: "/about", label: "About", icon: Info, summary: "The research project, data and method behind this demo." },
];

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.path === pathname);
}
