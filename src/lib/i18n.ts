export type Language = "en" | "id";
export type ThemePreset = "default" | "blue" | "green" | "purple" | "orange";

export const THEME_PRESETS: Record<
  ThemePreset,
  { label: string; primary?: string; primaryForeground?: string }
> = {
  default: { label: "Default" },
  blue: {
    label: "Blue",
    primary: "oklch(0.546 0.245 262.881)",
    primaryForeground: "oklch(0.985 0 0)",
  },
  green: {
    label: "Green",
    primary: "oklch(0.596 0.145 163.225)",
    primaryForeground: "oklch(0.985 0 0)",
  },
  purple: {
    label: "Purple",
    primary: "oklch(0.558 0.288 302.321)",
    primaryForeground: "oklch(0.985 0 0)",
  },
  orange: {
    label: "Orange",
    primary: "oklch(0.646 0.222 41.116)",
    primaryForeground: "oklch(0.985 0 0)",
  },
};

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    Dashboard: "Dashboard",
    Hotspot: "Hotspot",
    "User List": "User List",
    "Add User": "Add User",
    Generate: "Generate",
    "User Profiles": "User Profiles",
    "Add Profile": "Add Profile",
    Active: "Active",
    Hosts: "Hosts",
    "IP Bindings": "IP Bindings",
    Cookies: "Cookies",
    "Quick Print": "Quick Print",
    Vouchers: "Vouchers",
    Log: "Log",
    "Hotspot Log": "Hotspot Log",
    "User Log": "User Log",
    System: "System",
    Scheduler: "Scheduler",
    Reboot: "Reboot",
    Shutdown: "Shutdown",
    PPP: "PPP",
    Secrets: "Secrets",
    Profiles: "Profiles",
    "DHCP Leases": "DHCP Leases",
    "Traffic Monitor": "Traffic Monitor",
    Report: "Report",
    Settings: "Settings",
    "Session Settings": "Session Settings",
    "Admin Settings": "Admin Settings",
    "Upload Logo": "Upload Logo",
    "Template Editor": "Template Editor",
    About: "About",
  },
  id: {
    Dashboard: "Dasbor",
    Hotspot: "Hotspot",
    "User List": "Daftar User",
    "Add User": "Tambah User",
    Generate: "Generate Voucher",
    "User Profiles": "Profil User",
    "Add Profile": "Tambah Profil",
    Active: "Aktif",
    Hosts: "Host",
    "IP Bindings": "IP Binding",
    Cookies: "Cookie",
    "Quick Print": "Cetak Cepat",
    Vouchers: "Voucher",
    Log: "Log",
    "Hotspot Log": "Log Hotspot",
    "User Log": "Log User",
    System: "Sistem",
    Scheduler: "Penjadwal",
    Reboot: "Mulai Ulang",
    Shutdown: "Matikan",
    PPP: "PPP",
    Secrets: "Secret",
    Profiles: "Profil",
    "DHCP Leases": "DHCP Lease",
    "Traffic Monitor": "Monitor Trafik",
    Report: "Laporan",
    Settings: "Pengaturan",
    "Session Settings": "Pengaturan Sesi",
    "Admin Settings": "Pengaturan Admin",
    "Upload Logo": "Unggah Logo",
    "Template Editor": "Editor Template",
    About: "Tentang",
  },
};

export function translate(lang: Language, key: string): string {
  return TRANSLATIONS[lang]?.[key] || key;
}
