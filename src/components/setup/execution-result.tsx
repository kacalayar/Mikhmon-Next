"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  SkipForward,
  XCircle,
  LayoutDashboard,
  Users,
  RotateCcw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SetupApplyResponse, SetupStepStatus } from "@/types/setup";

interface ExecutionResultProps {
  result: SetupApplyResponse;
  onEditAgain: () => void;
  onRescan: () => void;
}

function getStatusBadge(status: SetupStepStatus) {
  switch (status) {
    case "success":
      return (
        <Badge className="bg-green-600 text-white hover:bg-green-600">
          Berhasil
        </Badge>
      );
    case "skipped":
      return <Badge variant="secondary">Dilewati</Badge>;
    case "warning":
      return (
        <Badge className="bg-amber-500 text-white hover:bg-amber-500">
          Peringatan
        </Badge>
      );
    case "failed":
      return <Badge variant="destructive">Gagal</Badge>;
  }
}

function getStatusIcon(status: SetupStepStatus) {
  switch (status) {
    case "success":
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />;
    case "skipped":
      return <SkipForward className="h-4 w-4 shrink-0 text-muted-foreground" />;
    case "warning":
      return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />;
    case "failed":
      return <XCircle className="h-4 w-4 shrink-0 text-destructive" />;
  }
}

export function ExecutionResult({
  result,
  onEditAgain,
  onRescan,
}: ExecutionResultProps) {
  const { summary } = result;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Hasil Eksekusi Easy Setup</h2>
          <p className="text-sm text-muted-foreground">
            {summary.failed === 0
              ? "Konfigurasi selesai diterapkan ke MikroTik."
              : "Proses selesai dengan beberapa error. Periksa detail langkah di bawah."}
          </p>
        </div>
        {result.backupName && (
          <Badge variant="outline" className="w-fit">
            Backup: {result.backupName}.backup
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600">
              {summary.success}
            </p>
            <p className="text-xs text-muted-foreground">Berhasil</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-muted-foreground">
              {summary.skipped}
            </p>
            <p className="text-xs text-muted-foreground">Dilewati</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-500">
              {summary.warning}
            </p>
            <p className="text-xs text-muted-foreground">Peringatan</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-destructive">
              {summary.failed}
            </p>
            <p className="text-xs text-muted-foreground">Gagal</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Log Langkah Konfigurasi ({summary.total} langkah)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {result.steps.map((step) => (
              <div
                key={step.id}
                className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">{getStatusIcon(step.status)}</div>
                  <div>
                    <p className="text-sm font-medium">{step.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {step.message}
                    </p>
                  </div>
                </div>
                <div className="pl-6 sm:pl-0">
                  {getStatusBadge(step.status)}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onEditAgain}>
            Edit Konfigurasi Lagi
          </Button>
          <Button type="button" variant="outline" onClick={onRescan}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Scan Ulang Router
          </Button>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/hotspot/users/generate">
              <Users className="mr-2 h-4 w-4" />
              Generate Voucher
            </Link>
          </Button>
          <Button asChild>
            <Link href="/">
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Ke Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
