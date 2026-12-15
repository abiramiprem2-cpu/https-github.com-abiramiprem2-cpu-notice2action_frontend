import {
  BarChart3,
  Bell,
  Calendar,
  Camera,
  CheckSquare,
  FileText,
  Globe,
  HelpCircle,
  Home,
  Palette,
  Settings,
  Sparkles,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import type { NavIconKey } from '@/routes/routeConfig';

const ICON_MAP = {
  dashboard: Home,
  scan: Camera,
  upload: Upload,
  documents: FileText,
  tasks: CheckSquare,
  reminders: Bell,
  calendar: Calendar,
  ai: Sparkles,
  profile: UserIcon,
  settings: Settings,
  language: Globe,
  help: HelpCircle,
  palette: Palette,
  charts: BarChart3,
} as const;

export function NavIcon({ icon, size = 18 }: { icon: NavIconKey; size?: number }) {
  const Icon = ICON_MAP[icon];
  return <Icon size={size} className="shrink-0" />;
}
