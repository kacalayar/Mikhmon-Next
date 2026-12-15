"use client";

import { useEffect, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export interface LogEntry {
  time: string;
  message: string;
  topics?: string;
}

interface LogViewerPageProps {
  title: string;
  topics: string;
  icon: React.ReactNode;
  columns: ColumnDef<LogEntry>[];
}

export function LogViewerPage({
  title,
  topics,
  icon,
  columns,
}: LogViewerPageProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  function refreshLogs() {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`/api/logs?topics=${encodeURIComponent(topics)}`);
        const data = await res.json();
        if (active && data.success) {
          setLogs(data.data.reverse());
        }
      } catch (error) {
        console.error("Failed to refresh logs:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [topics, reloadKey]);

  if (loading) {
    return <PageSkeleton rows={8} columns={3} />;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <Card className="flex flex-col overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {icon}
            <span>{title}</span>
            <span className="text-sm font-normal text-muted-foreground">
              |{" "}
              <button
                type="button"
                onClick={refreshLogs}
                className="cursor-pointer hover:text-primary"
              >
                <RefreshCw className="inline h-3 w-3" />
              </button>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <DataTable
            columns={columns}
            data={logs}
            searchPlaceholder="Search logs..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
