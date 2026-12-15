"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Users } from "lucide-react";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";
import {
  LogViewerPage,
  type LogEntry,
} from "@/components/log/log-viewer-page";

export default function UserLogPage() {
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
        accessorKey: "message",
        header: "Message",
        cell: ({ row }) => (
          <span className="text-xs">{row.getValue("message")}</span>
        ),
      },
      {
        accessorKey: "topics",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Topics" />
        ),
        cell: ({ row }) => (
          <span className="text-xs">{row.getValue("topics") || "-"}</span>
        ),
      },
    ],
    [],
  );

  return (
    <LogViewerPage
      title="User Log"
      topics="account"
      icon={<Users className="h-5 w-5" />}
      columns={columns}
    />
  );
}
