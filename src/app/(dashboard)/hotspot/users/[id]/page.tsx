"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Save,
  X,
  RotateCcw,
  Trash2,
  Share2,
} from "lucide-react";
import { shareVoucherWhatsApp } from "@/components/print";
import { FormSkeleton } from "@/components/ui/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  HotspotUserFormTable,
  type HotspotServerOption,
} from "@/components/hotspot/hotspot-user-form-table";
import { toast } from "sonner";
import type { HotspotUser, HotspotUserProfile } from "@/types/routeros";

export default function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const decodedId = decodeURIComponent(id);
  const router = useRouter();

  const [profiles, setProfiles] = useState<HotspotUserProfile[]>([]);
  const [servers, setServers] = useState<HotspotServerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [usage, setUsage] = useState({
    uptime: "-",
    bytesIn: "0",
    bytesOut: "0",
  });

  const [formData, setFormData] = useState({
    server: "all",
    name: "",
    password: "",
    profile: "",
    macAddress: "",
    timeLimit: "",
    dataLimit: "",
    dataUnit: "1048576",
    comment: "",
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [usersRes, profilesRes, serversRes] = await Promise.all([
          fetch("/api/hotspot/users"),
          fetch("/api/hotspot/profiles"),
          fetch("/api/hotspot/servers"),
        ]);
        const [usersData, profilesData, serversData] = await Promise.all([
          usersRes.json(),
          profilesRes.json(),
          serversRes.json(),
        ]);

        if (profilesData.success) setProfiles(profilesData.data);
        if (serversData.success) setServers(serversData.data);

        if (usersData.success) {
          const found = (usersData.data as HotspotUser[]).find(
            (u) => u[".id"] === decodedId,
          );
          if (!found) {
            toast.error("User not found");
            router.push("/hotspot/users");
            return;
          }

          const rawBytes = parseInt(found["limit-bytes-total"] || "0", 10);
          let dataLimit = "";
          let dataUnit = "1048576";
          if (rawBytes > 0) {
            if (rawBytes % 1073741824 === 0) {
              dataLimit = String(rawBytes / 1073741824);
              dataUnit = "1073741824";
            } else {
              dataLimit = String(Math.round(rawBytes / 1048576));
            }
          }

          setFormData({
            server: found.server || "all",
            name: found.name || "",
            password: found.password || "",
            profile: found.profile || "",
            macAddress: found["mac-address"] || "",
            timeLimit: found["limit-uptime"] || "",
            dataLimit,
            dataUnit,
            comment: found.comment || "",
          });
          setUsage({
            uptime: found.uptime || "-",
            bytesIn: found["bytes-in"] || "0",
            bytesOut: found["bytes-out"] || "0",
          });
        }
      } catch {
        toast.error("Failed to load user");
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, [decodedId, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.name || !formData.profile) {
      toast.error("Name dan Profile wajib diisi");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        id: decodedId,
        server: formData.server,
        name: formData.name,
        password: formData.password,
        profile: formData.profile,
        "mac-address": formData.macAddress,
        "limit-uptime": formData.timeLimit,
        "limit-bytes-total": formData.dataLimit
          ? String(parseInt(formData.dataLimit) * parseInt(formData.dataUnit))
          : "0",
        comment: formData.comment,
      };

      const res = await fetch("/api/hotspot/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("User updated successfully");
        router.push("/hotspot/users");
      } else {
        toast.error(data.error || "Failed to update user");
      }
    } catch {
      toast.error("Failed to update user");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetCounters() {
    try {
      const res = await fetch("/api/hotspot/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: decodedId, action: "reset" }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Counters reset");
        setUsage({ uptime: "0s", bytesIn: "0", bytesOut: "0" });
      } else {
        toast.error(data.error || "Failed to reset counters");
      }
    } catch {
      toast.error("Failed to reset counters");
    }
  }

  async function handleDelete() {
    if (!confirm(`Delete user "${formData.name}"?`)) return;
    try {
      const res = await fetch(
        `/api/hotspot/users?id=${encodeURIComponent(decodedId)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (data.success) {
        toast.success("User deleted");
        router.push("/hotspot/users");
      } else {
        toast.error(data.error || "Failed to delete user");
      }
    } catch {
      toast.error("Failed to delete user");
    }
  }

  if (loading) return <FormSkeleton />;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Edit User: {formData.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push("/hotspot/users")}
                  >
                    <X className="mr-1 h-4 w-4" />
                    Close
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-1 h-4 w-4" />
                    )}
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetCounters}
                  >
                    <RotateCcw className="mr-1 h-4 w-4" />
                    Reset Counters
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      shareVoucherWhatsApp({
                        username: formData.name,
                        password: formData.password,
                        profile: formData.profile,
                        timeLimit: formData.timeLimit || undefined,
                      })
                    }
                  >
                    <Share2 className="mr-1 h-4 w-4" />
                    WhatsApp
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleDelete}
                  >
                    <Trash2 className="mr-1 h-4 w-4" />
                    Delete
                  </Button>
                </div>

                <HotspotUserFormTable
                  formData={formData}
                  setFormData={setFormData}
                  servers={servers}
                  profiles={profiles}
                  showMacAddress
                  timeLimitPlaceholder="e.g. 1h, 1d"
                />
              </CardContent>
            </Card>
          </div>

          <div>
            <Card>
              <CardHeader>
                <CardTitle>Usage Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Uptime</span>
                  <span className="font-medium">{usage.uptime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Bytes In</span>
                  <span className="font-medium">{usage.bytesIn}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Bytes Out</span>
                  <span className="font-medium">{usage.bytesOut}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
