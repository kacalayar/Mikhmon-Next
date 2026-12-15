"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  Play,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateRouterOSScript } from "@/lib/setup-script-generator";
import type { RouterInspectionResult, SetupConfig } from "@/types/setup";
import { toast } from "sonner";

interface ScriptPreviewProps {
  config: SetupConfig;
  inspection: RouterInspectionResult;
  applying: boolean;
  onChangeOptions: (options: SetupConfig["options"]) => void;
  onBack: () => void;
  onApply: () => void;
}

export function ScriptPreview({
  config,
  inspection,
  applying,
  onChangeOptions,
  onBack,
  onApply,
}: ScriptPreviewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const scriptText = useMemo(
    () => generateRouterOSScript(config, inspection.majorVersion),
    [config, inspection.majorVersion],
  );

  const mgmtAffected = useMemo(() => {
    const mgmt = inspection.managementInterface;
    if (!mgmt) return false;
    const inWan = config.wan.enabled && config.wan.interface === mgmt;
    const inP2p =
      config.p2p.enabled && config.p2p.links.some((l) => l.interface === mgmt);
    const inBridge =
      config.bridge.enabled &&
      config.bridge.bridges.some((b) => b.ports.includes(mgmt));
    return inWan || inP2p || inBridge;
  }, [config, inspection.managementInterface]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopied(true);
      toast.success("Script .rsc disalin ke clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Gagal menyalin script");
    }
  }

  function handleDownload() {
    const blob = new Blob([scriptText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mikrotik-easy-setup-v${inspection.majorVersion}.rsc`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Review & Preview Script (.rsc)</h2>
        <p className="text-sm text-muted-foreground">
          Periksa ringkasan perubahan sebelum menerapkan langsung ke MikroTik
          atau unduh file <code>.rsc</code> untuk dijalankan via Winbox Terminal.
        </p>
      </div>

      {mgmtAffected && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">
              Perhatian: Port Manajemen ({inspection.managementInterface})
              Terdampak
            </p>
            <p className="text-xs opacity-90">
              Port yang sedang dipakai Mikhmon Next masuk dalam konfigurasi baru.
              Untuk mencegah putusnya koneksi di tengah proses, pengikatan port
              manajemen akan dijalankan pada urutan paling akhir.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Ringkasan Modul Aktif
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span>System, Clock & DNS</span>
              <Badge variant={config.system.enabled ? "default" : "secondary"}>
                {config.system.enabled ? config.system.identity : "Nonaktif"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>WAN & NAT Masquerade</span>
              <Badge variant={config.wan.enabled ? "default" : "secondary"}>
                {config.wan.enabled
                  ? `${config.wan.mode.toUpperCase()} (${config.wan.interface})`
                  : "Nonaktif"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Bridge & Ports</span>
              <Badge variant={config.bridge.enabled ? "default" : "secondary"}>
                {config.bridge.enabled
                  ? `${config.bridge.bridges.length} Bridge`
                  : "Nonaktif"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>P2P Static (/30)</span>
              <Badge variant={config.p2p.enabled ? "default" : "secondary"}>
                {config.p2p.enabled
                  ? `${config.p2p.links.length} Link`
                  : "Nonaktif"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Hotspot Voucher</span>
              <Badge variant={config.hotspot.enabled ? "default" : "secondary"}>
                {config.hotspot.enabled
                  ? `${config.hotspot.interface} (${config.hotspot.addressCidr})`
                  : "Nonaktif"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>PPPoE Server</span>
              <Badge
                variant={config.pppoeServer.enabled ? "default" : "secondary"}
              >
                {config.pppoeServer.enabled
                  ? `${config.pppoeServer.serviceName} (${config.pppoeServer.interface})`
                  : "Nonaktif"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Opsi Keamanan Eksekusi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label className="text-sm font-medium">
                  Auto-Backup Sebelum Apply
                </Label>
                <p className="text-xs text-muted-foreground">
                  Simpan file <code>.backup</code> di MikroTik sebelum perubahan
                </p>
              </div>
              <Switch
                checked={config.options.createBackupBeforeApply}
                onCheckedChange={(checked) =>
                  onChangeOptions({
                    ...config.options,
                    createBackupBeforeApply: checked,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label className="text-sm font-medium">
                  Mode Idempotent (Lewati Jika Sudah Ada)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Lewati item yang namanya sudah terdaftar agar tidak duplikat
                </p>
              </div>
              <Switch
                checked={config.options.skipExisting}
                onCheckedChange={(checked) =>
                  onChangeOptions({
                    ...config.options,
                    skipExisting: checked,
                  })
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Generated RouterOS Script (v{inspection.majorVersion})
          </CardTitle>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void handleCopy();
              }}
            >
              {copied ? (
                <Check className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Copy className="mr-1.5 h-3.5 w-3.5" />
              )}
              {copied ? "Disalin" : "Copy Script"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownload}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Download .rsc
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <pre className="max-h-96 overflow-auto rounded-md bg-muted p-4 font-mono text-xs leading-relaxed">
            {scriptText}
          </pre>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between pt-2">
        <Button type="button" variant="outline" onClick={onBack} disabled={applying}>
          Kembali Edit
        </Button>
        <Button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={applying}
        >
          {applying ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-2 h-4 w-4" />
          )}
          Terapkan ke MikroTik
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Terapkan Konfigurasi</DialogTitle>
            <DialogDescription>
              Konfigurasi akan langsung dikirim ke router{" "}
              <strong>{inspection.identity}</strong> ({inspection.managementIp}
              ).{" "}
              {config.options.createBackupBeforeApply
                ? "Auto-backup akan dibuat terlebih dahulu sebelum perubahan diterapkan."
                : "Auto-backup saat ini nonaktif."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                onApply();
              }}
            >
              Ya, Terapkan Sekarang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
