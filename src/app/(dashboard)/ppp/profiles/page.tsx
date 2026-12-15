"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Settings, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

interface PPPProfile {
  ".id": string;
  name: string;
  "local-address"?: string;
  "remote-address"?: string;
  "rate-limit"?: string;
  "session-timeout"?: string;
  "idle-timeout"?: string;
}

export default function PPPProfilesPage() {
  const [profiles, setProfiles] = useState<PPPProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    "local-address": "",
    "remote-address": "",
    "rate-limit": "",
    "session-timeout": "",
  });

  const loadProfiles = useCallback(() => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/ppp/profiles");
        const data = await res.json();
        if (active && data.success) {
          setProfiles(data.data);
        }
      } catch (error) {
        console.error("Failed to load profiles:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleDelete = useCallback(async (id: string, name: string) => {
    if (!confirm(`Delete PPP profile "${name}"?`)) return;
    try {
      const res = await fetch(
        `/api/ppp/profiles?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (data.success) {
        toast.success("PPP profile deleted");
        loadProfiles();
      } else {
        toast.error(data.error || "Failed to delete profile");
      }
    } catch {
      toast.error("Failed to delete profile");
    }
  }, [loadProfiles]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string> = { name: form.name.trim() };
      if (form["local-address"])
        payload["local-address"] = form["local-address"];
      if (form["remote-address"])
        payload["remote-address"] = form["remote-address"];
      if (form["rate-limit"]) payload["rate-limit"] = form["rate-limit"];
      if (form["session-timeout"])
        payload["session-timeout"] = form["session-timeout"];

      const res = await fetch("/api/ppp/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("PPP profile created");
        setDialogOpen(false);
        setForm({
          name: "",
          "local-address": "",
          "remote-address": "",
          "rate-limit": "",
          "session-timeout": "",
        });
        loadProfiles();
      } else {
        toast.error(data.error || "Failed to create profile");
      }
    } catch {
      toast.error("Failed to create profile");
    } finally {
      setSaving(false);
    }
  }

  const columns: ColumnDef<PPPProfile>[] = useMemo(
    () => [
      {
        id: "actions",
        header: () => <div className="text-center">{profiles.length}</div>,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <button
              onClick={() =>
                handleDelete(row.original[".id"], row.original.name)
              }
              className="cursor-pointer text-destructive hover:text-destructive/80"
              title={`Delete ${row.original.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Name" />
        ),
      },
      {
        accessorKey: "local-address",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Local Address" />
        ),
        cell: ({ row }) => row.getValue("local-address") || "-",
      },
      {
        accessorKey: "remote-address",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Remote Address" />
        ),
        cell: ({ row }) => row.getValue("remote-address") || "-",
      },
      {
        accessorKey: "rate-limit",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Rate Limit" />
        ),
        cell: ({ row }) => row.getValue("rate-limit") || "-",
      },
      {
        accessorKey: "session-timeout",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Session Timeout" />
        ),
        cell: ({ row }) => row.getValue("session-timeout") || "-",
      },
    ],
    [profiles.length, handleDelete],
  );

  if (loading) {
    return <PageSkeleton rows={5} columns={4} />;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            <span>PPP Profiles</span>
          </CardTitle>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1 h-4 w-4" />
                Add Profile
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add PPP Profile</DialogTitle>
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
                    <Label>Local Address</Label>
                    <Input
                      value={form["local-address"]}
                      onChange={(e) =>
                        setForm({ ...form, "local-address": e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Remote Address</Label>
                    <Input
                      value={form["remote-address"]}
                      onChange={(e) =>
                        setForm({ ...form, "remote-address": e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Rate Limit</Label>
                    <Input
                      value={form["rate-limit"]}
                      onChange={(e) =>
                        setForm({ ...form, "rate-limit": e.target.value })
                      }
                      placeholder="e.g. 5M/10M"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Session Timeout</Label>
                    <Input
                      value={form["session-timeout"]}
                      onChange={(e) =>
                        setForm({ ...form, "session-timeout": e.target.value })
                      }
                      placeholder="e.g. 1d"
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? "Saving..." : "Save Profile"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <DataTable
            columns={columns}
            data={profiles}
            searchPlaceholder="Search profiles..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
