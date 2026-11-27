"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type { ExpMode, LockUser } from "@/lib/mikhmon-scripts";

export interface ProfileFormValues {
  name: string;
  addressPool: string;
  sharedUsers: string;
  rateLimit: string;
  expmode: ExpMode;
  validity: string;
  price: string;
  sellingPrice: string;
  lockUser: LockUser;
  sessionTimeout: string;
  idleTimeout: string;
  keepaliveTimeout: string;
}

interface ProfileFormProps {
  title: string;
  profileId?: string;
  initialValues?: Partial<ProfileFormValues>;
}

const DEFAULT_VALUES: ProfileFormValues = {
  name: "",
  addressPool: "none",
  sharedUsers: "1",
  rateLimit: "",
  expmode: "0",
  validity: "",
  price: "",
  sellingPrice: "",
  lockUser: "Disable",
  sessionTimeout: "",
  idleTimeout: "",
  keepaliveTimeout: "",
};

export function ProfileForm({
  title,
  profileId,
  initialValues,
}: ProfileFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<ProfileFormValues>({
    ...DEFAULT_VALUES,
    ...initialValues,
  });

  const isEdit = Boolean(profileId);
  const requiresValidity = formData.expmode !== "0";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Name is required");
      return;
    }

    if (requiresValidity && !formData.validity.trim()) {
      toast.error("Validity is required when Expired Mode is enabled");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        ...(isEdit ? { id: profileId! } : {}),
        name: formData.name.trim().replace(/\s+/g, "-"),
        "shared-users": formData.sharedUsers || "1",
        expmode: formData.expmode,
        lockUser: formData.lockUser,
      };

      if (formData.rateLimit) payload["rate-limit"] = formData.rateLimit;
      if (formData.sessionTimeout)
        payload["session-timeout"] = formData.sessionTimeout;
      if (formData.idleTimeout) payload["idle-timeout"] = formData.idleTimeout;
      if (formData.keepaliveTimeout)
        payload["keepalive-timeout"] = formData.keepaliveTimeout;
      if (formData.addressPool !== "none")
        payload["address-pool"] = formData.addressPool;
      if (formData.validity) payload.validity = formData.validity.trim();
      if (formData.price) payload.price = formData.price.trim();
      if (formData.sellingPrice)
        payload.sellingPrice = formData.sellingPrice.trim();

      const res = await fetch("/api/hotspot/profiles", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        toast.success(
          isEdit ? "Profile updated successfully" : "Profile created successfully",
        );
        router.push("/hotspot/profiles");
      } else {
        toast.error(data.error || "Failed to save profile");
      }
    } catch {
      toast.error("Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <form onSubmit={handleSubmit}>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>{title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => router.push("/hotspot/profiles")}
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

                <table className="w-full">
                  <tbody className="divide-y">
                    <tr>
                      <td className="w-44 py-3 pr-4 align-middle">Name</td>
                      <td className="py-3">
                        <Input
                          value={formData.name}
                          onChange={(e) =>
                            setFormData({ ...formData, name: e.target.value })
                          }
                          required
                          autoFocus
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">Address Pool</td>
                      <td className="py-3">
                        <Select
                          value={formData.addressPool}
                          onValueChange={(value) =>
                            setFormData({ ...formData, addressPool: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">none</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">Shared Users</td>
                      <td className="py-3">
                        <Input
                          type="number"
                          min={1}
                          value={formData.sharedUsers}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              sharedUsers: e.target.value,
                            })
                          }
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">
                        Rate Limit [up/down]
                      </td>
                      <td className="py-3">
                        <Input
                          value={formData.rateLimit}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              rateLimit: e.target.value,
                            })
                          }
                          placeholder="e.g. 512k/1M"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">Expired Mode</td>
                      <td className="py-3">
                        <Select
                          value={formData.expmode}
                          onValueChange={(value) =>
                            setFormData({
                              ...formData,
                              expmode: value as ExpMode,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">None</SelectItem>
                            <SelectItem value="rem">Remove</SelectItem>
                            <SelectItem value="ntf">Notice</SelectItem>
                            <SelectItem value="remc">
                              Remove &amp; Record
                            </SelectItem>
                            <SelectItem value="ntfc">
                              Notice &amp; Record
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                    {requiresValidity && (
                      <tr>
                        <td className="py-3 pr-4 align-middle">Validity *</td>
                        <td className="py-3">
                          <Input
                            value={formData.validity}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                validity: e.target.value,
                              })
                            }
                            placeholder="e.g. 1d, 6h, 30m"
                            required
                          />
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="py-3 pr-4 align-middle">Price</td>
                      <td className="py-3">
                        <Input
                          type="number"
                          min={0}
                          value={formData.price}
                          onChange={(e) =>
                            setFormData({ ...formData, price: e.target.value })
                          }
                          placeholder="0"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">Selling Price</td>
                      <td className="py-3">
                        <Input
                          type="number"
                          min={0}
                          value={formData.sellingPrice}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              sellingPrice: e.target.value,
                            })
                          }
                          placeholder="0"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">Lock User</td>
                      <td className="py-3">
                        <Select
                          value={formData.lockUser}
                          onValueChange={(value) =>
                            setFormData({
                              ...formData,
                              lockUser: value as LockUser,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Disable">Disable</SelectItem>
                            <SelectItem value="Enable">Enable</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">
                        Session Timeout
                      </td>
                      <td className="py-3">
                        <Input
                          value={formData.sessionTimeout}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              sessionTimeout: e.target.value,
                            })
                          }
                          placeholder="e.g. 1h, 30m"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">Idle Timeout</td>
                      <td className="py-3">
                        <Input
                          value={formData.idleTimeout}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              idleTimeout: e.target.value,
                            })
                          }
                          placeholder="e.g. 5m"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-middle">
                        Keepalive Timeout
                      </td>
                      <td className="py-3">
                        <Input
                          value={formData.keepaliveTimeout}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              keepaliveTimeout: e.target.value,
                            })
                          }
                          placeholder="e.g. 2m"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          <div>
            <Card>
              <CardHeader>
                <CardTitle>Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-muted-foreground">
                <div>
                  <p className="font-medium text-foreground">Expired Mode</p>
                  <p>
                    <b>Remove:</b> Hapus user otomatis saat masa aktif habis.
                  </p>
                  <p>
                    <b>Notice:</b> Batasi akses (limit-uptime 1s) saat expired.
                  </p>
                  <p>
                    <b>Remove &amp; Record / Notice &amp; Record:</b> Sama,
                    ditambah mencatat penjualan ke laporan.
                  </p>
                </div>
                <div>
                  <p className="font-medium text-foreground">
                    Format Validity &amp; Timeout
                  </p>
                  <p>s (detik), m (menit), h (jam), d (hari). Contoh: 30m, 1h, 1d</p>
                </div>
                <div>
                  <p className="font-medium text-foreground">Lock User</p>
                  <p>Mengunci voucher ke MAC address perangkat pertama yang login.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
