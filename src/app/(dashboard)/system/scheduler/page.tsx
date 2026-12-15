"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Clock, Trash2, RefreshCw, Plus, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { DataTable } from "@/components/ui/data-table";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";
import { PageSkeleton } from "@/components/ui/page-skeleton";

interface Scheduler {
  ".id": string;
  name: string;
  "start-date"?: string;
  "start-time"?: string;
  interval?: string;
  disabled?: string;
  "next-run"?: string;
  comment?: string;
}

export default function SchedulerPage() {
  const [schedulers, setSchedulers] = useState<Scheduler[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    "start-time": "00:00:00",
    interval: "00:05:00",
    "on-event": "",
    comment: "",
  });

  const refreshSchedulers = useCallback(() => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/system/scheduler");
        const data = await res.json();
        if (active && data.success) {
          setSchedulers(data.data);
        }
      } catch (error) {
        console.error("Failed to refresh schedulers:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleDelete = useCallback(async (id: string, name: string) => {
    if (!confirm(`Are you sure to delete scheduler (${name})?`)) return;

    try {
      const res = await fetch(
        `/api/system/scheduler?id=${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );
      const data = await res.json();

      if (data.success) {
        toast.success("Scheduler deleted");
        refreshSchedulers();
      } else {
        toast.error(data.error || "Failed to delete scheduler");
      }
    } catch {
      toast.error("Failed to delete scheduler");
    }
  }, [refreshSchedulers]);

  const handleToggle = useCallback(async (id: string, disabled: string) => {
    const action = disabled === "true" ? "enable" : "disable";
    try {
      const res = await fetch("/api/system/scheduler", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        refreshSchedulers();
      } else {
        toast.error(data.error || "Failed to update scheduler");
      }
    } catch {
      toast.error("Failed to update scheduler");
    }
  }, [refreshSchedulers]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/system/scheduler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Scheduler created");
        setDialogOpen(false);
        setForm({
          name: "",
          "start-time": "00:00:00",
          interval: "00:05:00",
          "on-event": "",
          comment: "",
        });
        refreshSchedulers();
      } else {
        toast.error(data.error || "Failed to create scheduler");
      }
    } catch {
      toast.error("Failed to create scheduler");
    } finally {
      setSaving(false);
    }
  }

  const columns: ColumnDef<Scheduler>[] = useMemo(
    () => [
      {
        id: "actions",
        header: () => <div className="text-center">{schedulers.length}</div>,
        cell: ({ row }) => {
          const scheduler = row.original;
          const isDisabled = scheduler.disabled === "true";
          return (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => handleDelete(scheduler[".id"], scheduler.name)}
                className="cursor-pointer text-destructive hover:text-destructive/80"
                title={`Remove ${scheduler.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                onClick={() =>
                  handleToggle(scheduler[".id"], scheduler.disabled || "false")
                }
                className={`cursor-pointer ${isDisabled ? "text-warning" : "text-foreground"}`}
                title={isDisabled ? "Enable" : "Disable"}
              >
                {isDisabled ? (
                  <Lock className="h-4 w-4" />
                ) : (
                  <Unlock className="h-4 w-4" />
                )}
              </button>
            </div>
          );
        },
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Name" />
        ),
      },
      {
        accessorKey: "start-time",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Start Time" />
        ),
        cell: ({ row }) => row.getValue("start-time") || "-",
      },
      {
        accessorKey: "interval",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Interval" />
        ),
        cell: ({ row }) => row.getValue("interval") || "-",
      },
      {
        accessorKey: "next-run",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Next Run" />
        ),
        cell: ({ row }) => row.getValue("next-run") || "-",
      },
      {
        accessorKey: "disabled",
        header: "Status",
        cell: ({ row }) => {
          const disabled = row.getValue("disabled");
          return disabled === "true" ? (
            <Badge variant="secondary">Disabled</Badge>
          ) : (
            <Badge variant="default">Enabled</Badge>
          );
        },
      },
      {
        accessorKey: "comment",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Comment" />
        ),
        cell: ({ row }) => row.getValue("comment") || "-",
      },
    ],
    [schedulers, handleDelete, handleToggle],
  );

  if (loading) {
    return <PageSkeleton rows={5} columns={5} />;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            <span>Scheduler</span>
            <span className="text-sm font-normal text-muted-foreground">
              |{" "}
              <button
                onClick={refreshSchedulers}
                className="cursor-pointer hover:text-primary"
              >
                <RefreshCw className="inline h-3 w-3" />
              </button>
            </span>
          </CardTitle>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1 h-4 w-4" />
                Add Scheduler
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Scheduler</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-3">
                <div className="space-y-1">
                  <Label>Name *</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Start Time</Label>
                    <Input
                      value={form["start-time"]}
                      onChange={(e) =>
                        setForm({ ...form, "start-time": e.target.value })
                      }
                      placeholder="00:00:00"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Interval *</Label>
                    <Input
                      value={form.interval}
                      onChange={(e) =>
                        setForm({ ...form, interval: e.target.value })
                      }
                      placeholder="00:05:00"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>On Event (Script) *</Label>
                  <Textarea
                    value={form["on-event"]}
                    onChange={(e) =>
                      setForm({ ...form, "on-event": e.target.value })
                    }
                    rows={4}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Comment</Label>
                  <Input
                    value={form.comment}
                    onChange={(e) =>
                      setForm({ ...form, comment: e.target.value })
                    }
                  />
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? "Saving..." : "Save Scheduler"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <DataTable
            columns={columns}
            data={schedulers}
            searchPlaceholder="Search schedulers..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
