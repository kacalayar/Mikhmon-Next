"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Link as LinkIcon, Trash2, Lock, Unlock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { DataTable } from "@/components/ui/data-table";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";
import { PageSkeleton } from "@/components/ui/page-skeleton";

interface IPBinding {
  ".id": string;
  "mac-address": string;
  address?: string;
  "to-address"?: string;
  server?: string;
  comment?: string;
  disabled?: string;
  bypassed?: string;
}

export default function IPBindingPage() {
  const [bindings, setBindings] = useState<IPBinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    "mac-address": "",
    address: "",
    "to-address": "",
    server: "all",
    type: "bypassed" as "regular" | "bypassed" | "blocked",
    comment: "",
  });

  const refreshBindings = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/hotspot/ip-binding");
        const data = await res.json();
        if (active && data.success) {
          setBindings(data.data);
        }
      } catch (error) {
        console.error("Failed to refresh bindings:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleDeleteBinding = useCallback(async (id: string, mac: string) => {
    if (!confirm(`Are you sure to delete (${mac})?`)) return;

    try {
      const res = await fetch(`/api/hotspot/ip-binding?id=${id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (data.success) {
        toast.success("IP Binding deleted");
        refreshBindings();
      } else {
        toast.error(data.error || "Failed to delete binding");
      }
    } catch (error) {
      console.error("Failed to delete binding:", error);
      toast.error("Failed to delete binding");
    }
  }, [refreshBindings]);

  const handleToggleBinding = useCallback(
    async (id: string, currentStatus: string) => {
      try {
        const action = currentStatus === "true" ? "enable" : "disable";
        const res = await fetch("/api/hotspot/ip-binding", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action }),
        });
        const data = await res.json();

        if (data.success) {
          toast.success(data.message);
          refreshBindings();
        } else {
          toast.error(data.error || "Action failed");
        }
      } catch (error) {
        console.error("Action failed:", error);
        toast.error("Action failed");
      }
    },
    [refreshBindings],
  );

  const columns: ColumnDef<IPBinding>[] = useMemo(
    () => [
      {
        id: "actions",
        header: () => <div className="text-center">{bindings.length}</div>,
        cell: ({ row }) => {
          const binding = row.original;
          const isDisabled = binding.disabled === "true";
          return (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() =>
                  handleDeleteBinding(binding[".id"], binding["mac-address"])
                }
                className="cursor-pointer text-destructive hover:text-destructive/80"
                title={`Remove ${binding["mac-address"]}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                onClick={() =>
                  handleToggleBinding(
                    binding[".id"],
                    binding.disabled || "false",
                  )
                }
                className={`cursor-pointer ${isDisabled ? "text-warning hover:text-warning/80" : "text-foreground hover:text-foreground/80"}`}
                title={
                  isDisabled
                    ? `Enable Binding ${binding.address}`
                    : `Disable Binding ${binding.address}`
                }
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
        id: "type",
        header: "",
        cell: ({ row }) => {
          const binding = row.original;
          if (binding.bypassed === "true") {
            return (
              <Badge variant="secondary" className="text-info">
                P
              </Badge>
            );
          }
          return null;
        },
      },
      {
        accessorKey: "comment",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Name" />
        ),
        cell: ({ row }) => row.getValue("comment") || "-",
      },
      {
        accessorKey: "mac-address",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="MAC Address" />
        ),
      },
      {
        accessorKey: "address",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Address" />
        ),
        cell: ({ row }) => row.getValue("address") || "-",
      },
      {
        accessorKey: "to-address",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="To Address" />
        ),
        cell: ({ row }) => row.getValue("to-address") || "-",
      },
      {
        accessorKey: "server",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Server" />
        ),
        cell: ({ row }) => row.getValue("server") || "all",
      },
    ],
    [bindings, handleDeleteBinding, handleToggleBinding],
  );

  async function handleAddBinding(e: React.FormEvent) {
    e.preventDefault();
    if (!form["mac-address"] && !form.address) {
      toast.error("MAC Address atau IP Address wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/hotspot/ip-binding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(form["mac-address"] ? { "mac-address": form["mac-address"] } : {}),
          ...(form.address ? { address: form.address } : {}),
          ...(form["to-address"] ? { "to-address": form["to-address"] } : {}),
          server: form.server,
          type: form.type,
          ...(form.comment ? { comment: form.comment } : {}),
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("IP Binding added");
        setDialogOpen(false);
        setForm({
          "mac-address": "",
          address: "",
          "to-address": "",
          server: "all",
          type: "bypassed",
          comment: "",
        });
        refreshBindings();
      } else {
        toast.error(data.error || "Failed to add binding");
      }
    } catch {
      toast.error("Failed to add binding");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <PageSkeleton rows={5} columns={5} />;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <LinkIcon className="h-5 w-5" />
            <span>IP Bindings</span>
          </CardTitle>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1 h-4 w-4" />
                Add Binding
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add IP Binding</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddBinding} className="space-y-3">
                <div className="space-y-1">
                  <Label>MAC Address</Label>
                  <Input
                    value={form["mac-address"]}
                    onChange={(e) =>
                      setForm({ ...form, "mac-address": e.target.value })
                    }
                    placeholder="00:11:22:33:44:55"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Address</Label>
                    <Input
                      value={form.address}
                      onChange={(e) =>
                        setForm({ ...form, address: e.target.value })
                      }
                      placeholder="192.168.88.10"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>To Address</Label>
                    <Input
                      value={form["to-address"]}
                      onChange={(e) =>
                        setForm({ ...form, "to-address": e.target.value })
                      }
                      placeholder="192.168.88.10"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Type</Label>
                  <Select
                    value={form.type}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        type: v as "regular" | "bypassed" | "blocked",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bypassed">bypassed</SelectItem>
                      <SelectItem value="regular">regular</SelectItem>
                      <SelectItem value="blocked">blocked</SelectItem>
                    </SelectContent>
                  </Select>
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
                  {saving ? "Saving..." : "Save Binding"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <DataTable
            columns={columns}
            data={bindings}
            searchPlaceholder="Search bindings..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
