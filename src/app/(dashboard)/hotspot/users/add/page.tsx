"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, X } from "lucide-react";
import { FormSkeleton } from "@/components/ui/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  HotspotUserFormTable,
  type HotspotServerOption,
} from "@/components/hotspot/hotspot-user-form-table";
import { toast } from "sonner";
import type { HotspotUserProfile } from "@/types/routeros";

export default function AddUserPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<HotspotUserProfile[]>([]);
  const [servers, setServers] = useState<HotspotServerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    server: "all",
    name: "",
    password: "",
    profile: "",
    timeLimit: "",
    dataLimit: "",
    dataUnit: "1048576", // MB
    comment: "",
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [profilesRes, serversRes] = await Promise.all([
          fetch("/api/hotspot/profiles"),
          fetch("/api/hotspot/servers"),
        ]);
        const [profilesData, serversData] = await Promise.all([
          profilesRes.json(),
          serversRes.json(),
        ]);
        if (profilesData.success) {
          setProfiles(profilesData.data);
          if (profilesData.data.length > 0) {
            setFormData((prev) => ({
              ...prev,
              profile: profilesData.data[0].name,
            }));
          }
        }
        if (serversData.success) {
          setServers(serversData.data);
        }
      } catch (error) {
        console.error("Failed to load data:", error);
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!formData.name || !formData.profile) {
      toast.error("Name dan Profile wajib diisi");
      return;
    }

    setSaving(true);
    try {
      const userMode = formData.name === formData.password ? "vc-" : "up-";
      const comment = formData.comment ? userMode + formData.comment : "";

      const userData: Record<string, string | boolean> = {
        name: formData.name,
        password: formData.password,
        profile: formData.profile,
        disabled: false,
      };

      if (formData.server !== "all") {
        userData.server = formData.server;
      }

      if (formData.timeLimit) {
        userData["limit-uptime"] = formData.timeLimit;
      }

      if (formData.dataLimit) {
        const bytes =
          parseInt(formData.dataLimit) * parseInt(formData.dataUnit);
        userData["limit-bytes-total"] = bytes.toString();
      }

      if (comment) {
        userData.comment = comment;
      }

      const res = await fetch("/api/hotspot/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userData),
      });
      const data = await res.json();

      if (data.success) {
        toast.success("User berhasil ditambahkan");
        router.push("/hotspot/users");
      } else {
        toast.error(data.error || "Gagal menambahkan user");
      }
    } catch {
      toast.error("Gagal menambahkan user");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <FormSkeleton />;
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Add User</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 flex gap-2">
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
                </div>
                <HotspotUserFormTable
                  formData={formData}
                  setFormData={setFormData}
                  servers={servers}
                  profiles={profiles}
                  passwordRequired
                  autoFocusName
                />
              </CardContent>
            </Card>
          </div>

          <div>
            <Card>
              <CardHeader>
                <CardTitle>Read Me</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-4">
                <div>
                  <p className="font-medium text-foreground">
                    Format Time Limit.
                  </p>
                  <p>
                    [wdhm] Example : 30d - 30days, 12h - 12hours, 4w3d - 31days.
                  </p>
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    Add User with Time Limit.
                  </p>
                  <p>Should Time Limit &lt; Validity.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
