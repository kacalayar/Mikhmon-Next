"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  RefreshCw,
  Router,
  Wand2,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TemplateSelector } from "@/components/setup/template-selector";
import { SetupConfigForm } from "@/components/setup/setup-config-form";
import { ScriptPreview } from "@/components/setup/script-preview";
import { ExecutionResult } from "@/components/setup/execution-result";
import {
  BUILT_IN_SETUP_TEMPLATES,
  createEmptySetupConfig,
  mapPresetToInterfaces,
} from "@/lib/setup-presets";
import type {
  RouterInspectionResult,
  SetupApplyResponse,
  SetupConfig,
  SetupTemplate,
  SetupTemplateCategory,
} from "@/types/setup";
import { toast } from "sonner";

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS: { step: WizardStep; title: string }[] = [
  { step: 1, title: "Pilih Template" },
  { step: 2, title: "Konfigurasi" },
  { step: 3, title: "Preview & Review" },
  { step: 4, title: "Hasil" },
];

export default function EasySetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<WizardStep>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<RouterInspectionResult | null>(
    null,
  );
  const [templates, setTemplates] = useState<SetupTemplate[]>(
    BUILT_IN_SETUP_TEMPLATES,
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    null,
  );
  const [config, setConfig] = useState<SetupConfig>(createEmptySetupConfig);
  const [applying, setApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<SetupApplyResponse | null>(
    null,
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inspectRes, tplRes] = await Promise.all([
        fetch("/api/setup/inspect"),
        fetch("/api/setup/templates"),
      ]);

      if (inspectRes.status === 401 || tplRes.status === 401) {
        router.push("/sessions");
        return;
      }

      const inspectJson = await inspectRes.json();
      const tplJson = await tplRes.json();

      if (!inspectJson.success) {
        setError(inspectJson.error || "Gagal menginspeksi router MikroTik");
        return;
      }

      setInspection(inspectJson.data);
      if (tplJson.success && Array.isArray(tplJson.data)) {
        setTemplates(tplJson.data);
      } else {
        setTemplates(BUILT_IN_SETUP_TEMPLATES);
      }
    } catch {
      setError("Gagal terhubung ke server untuk inspeksi router");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function handleSelectTemplate(template: SetupTemplate) {
    if (!inspection) return;
    setSelectedTemplateId(template.id);
    const mapped = mapPresetToInterfaces(template.config, inspection);
    setConfig(mapped);
    setStep(2);
  }

  function handleStartEmpty() {
    setSelectedTemplateId(null);
    const empty = createEmptySetupConfig();
    if (inspection) {
      setConfig(mapPresetToInterfaces(empty, inspection));
    } else {
      setConfig(empty);
    }
    setStep(2);
  }

  async function handleSaveCustomTemplate(payload: {
    name: string;
    description: string;
    category: SetupTemplateCategory;
    config: SetupConfig;
  }): Promise<boolean> {
    try {
      const res = await fetch("/api/setup/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && json.data) {
        toast.success("Custom template berhasil disimpan");
        setTemplates((prev) => [...prev, json.data]);
        return true;
      }
      toast.error(json.error || "Gagal menyimpan custom template");
      return false;
    } catch {
      toast.error("Gagal menyimpan custom template");
      return false;
    }
  }

  async function handleDeleteCustomTemplate(id: string, name: string) {
    if (!confirm(`Hapus custom template "${name}"?`)) return;
    try {
      const res = await fetch(`/api/setup/templates/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Custom template dihapus");
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        if (selectedTemplateId === id) {
          setSelectedTemplateId(null);
        }
      } else {
        toast.error(json.error || "Gagal menghapus template");
      }
    } catch {
      toast.error("Gagal menghapus template");
    }
  }

  async function handleApply() {
    setApplying(true);
    try {
      const res = await fetch("/api/setup/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setApplyResult(json.data);
        setStep(4);
        if (json.data.summary.failed === 0) {
          toast.success("Konfigurasi berhasil diterapkan ke MikroTik");
        } else {
          toast.warning("Selesai dengan beberapa error. Periksa detail log.");
        }
      } else {
        toast.error(json.error || "Gagal menerapkan konfigurasi");
      }
    } catch {
      toast.error("Koneksi ke server gagal saat menerapkan konfigurasi");
    } finally {
      setApplying(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-6 rounded" />
          <Skeleton className="h-7 w-48" />
        </div>
        <Skeleton className="h-28 w-full rounded-lg" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-lg" />
          <Skeleton className="h-44 rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !inspection) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Gagal Memuat Easy Setup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {error || "Router tidak dapat dijangkau."}
            </p>
            <Button
              type="button"
              onClick={() => {
                void loadData();
              }}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusBadge =
    inspection.configurationStatus === "unconfigured" ? (
      <Badge variant="destructive">Belum Dikonfigurasi</Badge>
    ) : inspection.configurationStatus === "partial" ? (
      <Badge className="bg-amber-500 text-white hover:bg-amber-500">
        Konfigurasi Sebagian
      </Badge>
    ) : (
      <Badge className="bg-green-600 text-white hover:bg-green-600">
        Terkonfigurasi
      </Badge>
    );

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Wand2 className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-xl font-bold md:text-2xl">
              MikroTik Easy Setup
            </h1>
            <p className="text-xs text-muted-foreground">
              Auto-konfigurasi cepat untuk WAN, Bridge, P2P (/30), Hotspot
              Voucher & PPPoE Server
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void loadData();
          }}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Scan Ulang Router
        </Button>
      </div>

      {/* Router Inspection Status Card */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Router className="h-5 w-5" />
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{inspection.identity}</span>
                <Badge variant="outline">v{inspection.version}</Badge>
                {statusBadge}
              </div>
              <p className="text-xs text-muted-foreground">
                Board: {inspection.boardName} • Port Fisik:{" "}
                {inspection.interfaces.length} • Mgmt IP:{" "}
                {inspection.managementIp}
                {inspection.managementInterface
                  ? ` (${inspection.managementInterface})`
                  : ""}
              </p>
              {inspection.statusReasons.length > 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Catatan: {inspection.statusReasons.join(" • ")}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="secondary">
              Hotspot: {inspection.hotspotServers.length}
            </Badge>
            <Badge variant="secondary">
              PPPoE: {inspection.pppoeServers.length}
            </Badge>
            <Badge variant="secondary">
              Bridge: {inspection.bridges.length}
            </Badge>
            <Badge variant="secondary">NAT: {inspection.natRulesCount}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {STEP_LABELS.map((item) => {
          const isCurrent = step === item.step;
          const isDone = step > item.step;
          const clickable = item.step < 4 && step !== 4 && item.step <= step;
          return (
            <button
              key={item.step}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && setStep(item.step)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                isCurrent
                  ? "border-primary bg-primary/10 font-semibold text-primary"
                  : isDone
                    ? "border-green-600/40 bg-green-500/10 text-green-700 dark:text-green-400"
                    : "text-muted-foreground"
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px]">
                {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : item.step}
              </span>
              <span className="truncate">{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Wizard Content */}
      {step === 1 && (
        <TemplateSelector
          templates={templates}
          selectedTemplateId={selectedTemplateId}
          onSelectTemplate={handleSelectTemplate}
          onStartEmpty={handleStartEmpty}
          onDeleteCustomTemplate={(id, name) => {
            void handleDeleteCustomTemplate(id, name);
          }}
        />
      )}

      {step === 2 && (
        <SetupConfigForm
          config={config}
          inspection={inspection}
          onChange={setConfig}
          onBack={() => setStep(1)}
          onNext={() => setStep(3)}
          onSaveTemplate={handleSaveCustomTemplate}
        />
      )}

      {step === 3 && (
        <ScriptPreview
          config={config}
          inspection={inspection}
          applying={applying}
          onChangeOptions={(options) => setConfig({ ...config, options })}
          onBack={() => setStep(2)}
          onApply={() => {
            void handleApply();
          }}
        />
      )}

      {step === 4 && applyResult && (
        <ExecutionResult
          result={applyResult}
          onEditAgain={() => setStep(2)}
          onRescan={() => {
            setStep(1);
            void loadData();
          }}
        />
      )}
    </div>
  );
}
