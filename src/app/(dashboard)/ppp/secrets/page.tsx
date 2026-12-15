"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { KeyRound, Trash2, Plus, Lock, Unlock } from "lucide-react";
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

interface PPPSecret {
  ".id": string;
  name: string;
  password?: string;
  service?: string;
  profile?: string;
  "local-address"?: string;
  "remote-address"?: string;
  disabled?: string;
  comment?: string;
}

export default function PPPSecretsPage() {
  const [secrets, setSecrets] = useState<PPPSecret[]>([]);
  const [profiles, setProfiles] = useState<{ name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    password: "",
    service: "any",
    profile: "default",
    "local-address": "",
    "remote-address": "",
    comment: "",
  });

  const refreshSecrets = useCallback(() => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [secRes, profRes] = await Promise.all([
          fetch("/api/ppp/secrets"),
          fetch("/api/ppp/profiles"),
        ]);
        const [secData, profData] = await Promise.all([
          secRes.json(),
          profRes.json(),
        ]);
        if (!active) return;
        if (secData.success) setSecrets(secData.data);
        if (profData.success) setProfiles(profData.data);
      } catch (error) {
        console.error("Failed to refresh secrets:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleDelete = useCallback(async (id: string, name: string) => {
    if (!confirm(`Are you sure to delete secret (${name})?`)) return;

    try {
      const res = await fetch(`/api/ppp/secrets?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (data.success) {
        toast.success("Secret deleted");
        refreshSecrets();
      } else {
        toast.error(data.error || "Failed to delete secret");
      }
    } catch {
      toast.error("Failed to delete secret");
    }
  }, [refreshSecrets]);

  const handleToggle = useCallback(async (id: string, disabled: string) => {
    const action = disabled === "true" ? "enable" : "disable";
    try {
      const res = await fetch("/api/ppp/secrets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        refreshSecrets();
      } else {
        toast.error(data.error || "Action failed");
      }
    } catch {
      toast.error("Action failed");
    }
  }, [refreshSecrets]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        name: form.name.trim(),
        service: form.service,
        profile: form.profile,
      };
      if (form.password) payload.password = form.password;
      if (form["local-address"])
        payload["local-address"] = form["local-address"];
      if (form["remote-address"])
        payload["remote-address"] = form["remote-address"];
      if (form.comment) payload.comment = form.comment;

      const res = await fetch("/api/ppp/secrets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("PPP secret created");
        setDialogOpen(false);
        setForm({
          name: "",
          password: "",
          service: "any",
          profile: "default",
          "local-address": "",
          "remote-address": "",
          comment: "",
        });
        refreshSecrets();
      } else {
        toast.error(data.error || "Failed to create secret");
      }
    } catch {
      toast.error("Failed to create secret");
    } finally {
      setSaving(false);
    }
  }

  const columns: ColumnDef<PPPSecret>[] = useMemo(
    () => [
      {
        id: "actions",
        header: () => <div className="text-center">{secrets.length}</div>,
        cell: ({ row }) => {
          const secret = row.original;
          const isDisabled = secret.disabled === "true";
          return (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => handleDelete(secret[".id"], secret.name)}
                className="cursor-pointer text-destructive hover:text-destructive/80"
                title={`Remove ${secret.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                onClick={() =>
                  handleToggle(secret[".id"], secret.disabled || "false")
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
        accessorKey: "service",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Service" />
        ),
        cell: ({ row }) => row.getValue("service") || "any",
      },
      {
        accessorKey: "profile",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Profile" />
        ),
        cell: ({ row }) => row.getValue("profile") || "default",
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
        accessorKey: "disabled",
        header: "Status",
        cell: ({ row }) => {
          const disabled = row.getValue("disabled");
          return disabled === "true" ? (
            <Badge variant="secondary">Disabled</Badge>
          ) : (
            <Badge variant="default">Active</Badge>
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
    [secrets, handleDelete, handleToggle],
  );

  if (loading) {
    return <PageSkeleton rows={5} columns={5} />;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            <span>PPP Secrets</span>
          </CardTitle>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1 h-4 w-4" />
                Add Secret
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add PPP Secret</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAdd} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Name *</Label>
                    <Input
                      value={form.name}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Password</Label>
                    <Input
                      type="password"
                      value={form.password}
                      onChange={(e) =>
                        setForm({ ...form, password: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Service</Label>
                    <Select
                      value={form.service}
                      onValueChange={(v) => setForm({ ...form, service: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="any">any</SelectItem>
                        <SelectItem value="pppoe">pppoe</SelectItem>
                        <SelectItem value="l2tp">l2tp</SelectItem>
                        <SelectItem value="pptp">pptp</SelectItem>
                        <SelectItem value="ovpn">ovpn</SelectItem>
                        <SelectItem value="sstp">sstp</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Profile</Label>
                    <Select
                      value={form.profile}
                      onValueChange={(v) => setForm({ ...form, profile: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles.length === 0 ? (
                          <SelectItem value="default">default</SelectItem>
                        ) : (
                          profiles.map((p) => (
                            <SelectItem key={p.name} value={p.name}>
                              {p.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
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
                  {saving ? "Saving..." : "Save Secret"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <DataTable
            columns={columns}
            data={secrets}
            searchPlaceholder="Search secrets..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
