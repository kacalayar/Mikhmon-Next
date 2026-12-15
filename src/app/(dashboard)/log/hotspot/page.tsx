"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { FileText } from "lucide-react";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";
import {
  LogViewerPage,
  type LogEntry,
} from "@/components/log/log-viewer-page";

export default function HotspotLogPage() {
  const columns: ColumnDef<LogEntry>[] = useMemo(
    () => [
      {
        accessorKey: "time",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Time" />
        ),
        cell: ({ row }) => (
          <span className="text-xs">{row.getValue("time")}</span>
        ),
      },
      {
        id: "user",
        header: "User (IP)",
        cell: ({ row }) => {
          const message = row.original.message;
          if (message.startsWith("->")) {
            const parts = message.split(":");
            if (parts.length > 6) {
              return (
                <span className="text-xs">{parts.slice(1, 7).join(":")}</span>
              );
            }
            if (parts.length > 1) {
              return <span className="text-xs">{parts[1]}</span>;
            }
          }
          return "-";
        },
      },
      {
        id: "message",
        header: "Message",
        cell: ({ row }) => {
          const message = row.original.message;
          if (message.startsWith("->")) {
            const parts = message.split(":");
            if (parts.length > 6) {
              return (
                <span className="text-xs">
                  {parts.slice(7).join(":").replace("trying to", "").trim()}
                </span>
              );
            }
            if (parts.length > 2) {
              return (
                <span className="text-xs">
                  {parts.slice(2).join(":").replace("trying to", "").trim()}
                </span>
              );
            }
          }
          return <span className="text-xs">{message}</span>;
        },
      },
    ],
    [],
  );

  return (
    <LogViewerPage
      title="Hotspot Log"
      topics="hotspot,info,debug"
      icon={<FileText className="h-5 w-5" />}
      columns={columns}
    />
  );
}
