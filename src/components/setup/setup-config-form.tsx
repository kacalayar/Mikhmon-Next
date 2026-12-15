"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  Loader2,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { suggestPoolRange } from "@/lib/network-utils";
import type {
  RouterInspectionResult,
  SetupConfig,
  SetupTemplateCategory,
  WanMode,
} from "@/types/setup";

interface SetupConfigFormProps {
  config: SetupConfig;
  inspection: RouterInspectionResult;
  onChange: (next: SetupConfig) => void;
  onBack: () => void;
  onNext: () => void;
  onSaveTemplate: (payload: {
    name: string;
    description: string;
    category: SetupTemplateCategory;
    config: SetupConfig;
  }) => Promise<boolean>;
}

const VIRTUAL_TYPES = new Set([
  "bridge",
  "pppoe-out",
  "pppoe-in",
  "vlan",
  "loopback",
  "vpls",
  "ovpn-out",
  "l2tp-out",
  "eoip-tunnel",
  "gre-tunnel",
]);

export function SetupConfigForm({
  config,
  inspection,
  onChange,
  onBack,
  onNext,
  onSaveTemplate,
}: SetupConfigFormProps) {
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [tplCategory, setTplCategory] =
    useState<SetupTemplateCategory>("custom");
  const [savingTpl, setSavingTpl] = useState(false);

  const physicalInterfaces = inspection.interfaces.filter(
    (i) => !VIRTUAL_TYPES.has(i.type),
  );

  // Target interfaces available for Hotspot & PPPoE Server (includes newly defined bridges)
  const targetInterfaces = Array.from(
    new Set([
      ...(config.bridge.enabled
        ? config.bridge.bridges.map((b) => b.name).filter(Boolean)
        : []),
      ...inspection.bridges.map((b) => b.name),
      ...physicalInterfaces.map((i) => i.name),
    ]),
  );

  const mgmtIface = inspection.managementInterface;

  async function handleSaveTemplateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tplName.trim()) return;
    setSavingTpl(true);
    const ok = await onSaveTemplate({
      name: tplName.trim(),
      description: tplDesc.trim(),
      category: tplCategory,
      config,
    });
    setSavingTpl(false);
    if (ok) {
      setSaveDialogOpen(false);
      setTplName("");
      setTplDesc("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Kustomisasi Parameter</h2>
          <p className="text-sm text-muted-foreground">
            Aktifkan atau sesuaikan modul yang akan diterapkan ke MikroTik{" "}
            <span className="font-medium text-foreground">
              {inspection.identity}
            </span>
            .
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSaveDialogOpen(true)}
        >
          <BookmarkPlus className="mr-2 h-4 w-4" />
          Simpan Custom Template
        </Button>
      </div>

      <Tabs defaultValue="wan" className="w-full">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1">
          <TabsTrigger value="system" className="flex-none">
            System & DNS {config.system.enabled ? "•" : ""}
          </TabsTrigger>
          <TabsTrigger value="wan" className="flex-none">
            WAN / Internet {config.wan.enabled ? "•" : ""}
          </TabsTrigger>
          <TabsTrigger value="bridge" className="flex-none">
            Bridge & Ports {config.bridge.enabled ? "•" : ""}
          </TabsTrigger>
          <TabsTrigger value="p2p" className="flex-none">
            P2P Static (/30) {config.p2p.enabled ? "•" : ""}
          </TabsTrigger>
          <TabsTrigger value="hotspot" className="flex-none">
            Hotspot Voucher {config.hotspot.enabled ? "•" : ""}
          </TabsTrigger>
          <TabsTrigger value="pppoe" className="flex-none">
            PPPoE Server {config.pppoeServer.enabled ? "•" : ""}
          </TabsTrigger>
        </TabsList>

        {/* SYSTEM & DNS TAB */}
        <TabsContent value="system">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">System, Clock & DNS</CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="toggle-system" className="text-xs">
                  Aktifkan
                </Label>
                <Switch
                  id="toggle-system"
                  checked={config.system.enabled}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      system: { ...config.system, enabled: checked },
                    })
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Router Identity</Label>
                <Input
                  disabled={!config.system.enabled}
                  value={config.system.identity}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      system: { ...config.system, identity: e.target.value },
                    })
                  }
                  placeholder="MikroTik-Hotspot"
                />
              </div>
              <div className="space-y-2">
                <Label>Timezone</Label>
                <Select
                  disabled={!config.system.enabled}
                  value={config.system.timezone}
                  onValueChange={(value) =>
                    onChange({
                      ...config,
                      system: { ...config.system, timezone: value },
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Asia/Jakarta">
                      Asia/Jakarta (WIB)
                    </SelectItem>
                    <SelectItem value="Asia/Makassar">
                      Asia/Makassar (WITA)
                    </SelectItem>
                    <SelectItem value="Asia/Jayapura">
                      Asia/Jayapura (WIT)
                    </SelectItem>
                    <SelectItem value="UTC">UTC</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>DNS Servers (pisahkan koma)</Label>
                <Input
                  disabled={!config.system.enabled}
                  value={config.system.dnsServers}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      system: { ...config.system, dnsServers: e.target.value },
                    })
                  }
                  placeholder="8.8.8.8,1.1.1.1"
                />
              </div>
              <div className="space-y-2">
                <Label>NTP Server</Label>
                <Input
                  disabled={!config.system.enabled || !config.system.enableNtp}
                  value={config.system.ntpServers}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      system: { ...config.system, ntpServers: e.target.value },
                    })
                  }
                  placeholder="id.pool.ntp.org"
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">Allow Remote Requests</p>
                  <p className="text-xs text-muted-foreground">
                    Izinkan klien LAN menggunakan router sebagai DNS resolver
                  </p>
                </div>
                <Switch
                  disabled={!config.system.enabled}
                  checked={config.system.allowRemoteRequests}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      system: {
                        ...config.system,
                        allowRemoteRequests: checked,
                      },
                    })
                  }
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">Aktifkan NTP Client</p>
                  <p className="text-xs text-muted-foreground">
                    Sinkronkan jam router otomatis untuk scheduler voucher
                  </p>
                </div>
                <Switch
                  disabled={!config.system.enabled}
                  checked={config.system.enableNtp}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      system: { ...config.system, enableNtp: checked },
                    })
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* WAN TAB */}
        <TabsContent value="wan">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">
                WAN / Sumber Internet & NAT
              </CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="toggle-wan" className="text-xs">
                  Aktifkan
                </Label>
                <Switch
                  id="toggle-wan"
                  checked={config.wan.enabled}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      wan: { ...config.wan, enabled: checked },
                    })
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Mode Koneksi WAN</Label>
                  <Select
                    disabled={!config.wan.enabled}
                    value={config.wan.mode}
                    onValueChange={(value) =>
                      onChange({
                        ...config,
                        wan: { ...config.wan, mode: value as WanMode },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dhcp">
                        DHCP Client (Modem / ISP Otomatis)
                      </SelectItem>
                      <SelectItem value="pppoe-client">
                        PPPoE Client (Dial ISP)
                      </SelectItem>
                      <SelectItem value="static-p2p">
                        Static IP / P2P (/30)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Interface Fisik WAN</Label>
                  <Select
                    disabled={!config.wan.enabled}
                    value={config.wan.interface}
                    onValueChange={(value) =>
                      onChange({
                        ...config,
                        wan: { ...config.wan, interface: value },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih interface" />
                    </SelectTrigger>
                    <SelectContent>
                      {physicalInterfaces.map((iface) => (
                        <SelectItem key={iface.name} value={iface.name}>
                          {iface.name} {iface.running ? "(Running)" : ""}{" "}
                          {mgmtIface === iface.name ? "⚠ Mgmt" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {config.wan.enabled && config.wan.interface === mgmtIface && (
                <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>{mgmtIface}</strong> adalah port manajemen yang
                    sedang dipakai Mikhmon Next saat ini. Pastikan Anda tidak
                    memutus akses API dari port ini.
                  </span>
                </div>
              )}

              {config.wan.mode === "pppoe-client" && (
                <div className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Nama Interface PPPoE Out</Label>
                    <Input
                      disabled={!config.wan.enabled}
                      value={config.wan.pppoeName}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          wan: { ...config.wan, pppoeName: e.target.value },
                        })
                      }
                      placeholder="pppoe-out1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Service Name (Opsional)</Label>
                    <Input
                      disabled={!config.wan.enabled}
                      value={config.wan.pppoeServiceName || ""}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          wan: {
                            ...config.wan,
                            pppoeServiceName: e.target.value,
                          },
                        })
                      }
                      placeholder="Kosongkan jika default"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Username PPPoE ISP</Label>
                    <Input
                      disabled={!config.wan.enabled}
                      value={config.wan.pppoeUsername}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          wan: { ...config.wan, pppoeUsername: e.target.value },
                        })
                      }
                      placeholder="user@isp.net"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Password PPPoE ISP</Label>
                    <Input
                      type="password"
                      disabled={!config.wan.enabled}
                      value={config.wan.pppoePassword}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          wan: { ...config.wan, pppoePassword: e.target.value },
                        })
                      }
                      placeholder="Masukkan password ISP"
                    />
                  </div>
                </div>
              )}

              {config.wan.mode === "static-p2p" && (
                <div className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Alamat IP WAN (CIDR)</Label>
                    <Input
                      disabled={!config.wan.enabled}
                      value={config.wan.address || ""}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          wan: { ...config.wan, address: e.target.value },
                        })
                      }
                      placeholder="172.16.0.2/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Gateway IP</Label>
                    <Input
                      disabled={!config.wan.enabled}
                      value={config.wan.gateway || ""}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          wan: { ...config.wan, gateway: e.target.value },
                        })
                      }
                      placeholder="172.16.0.1"
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 md:grid-cols-3">
                <div className="flex items-center justify-between rounded-md border p-3">
                  <Label className="text-xs">NAT Masquerade</Label>
                  <Switch
                    disabled={!config.wan.enabled}
                    checked={config.wan.enableNatMasquerade}
                    onCheckedChange={(checked) =>
                      onChange({
                        ...config,
                        wan: { ...config.wan, enableNatMasquerade: checked },
                      })
                    }
                  />
                </div>
                <div className="flex items-center justify-between rounded-md border p-3">
                  <Label className="text-xs">Add Default Route</Label>
                  <Switch
                    disabled={!config.wan.enabled}
                    checked={config.wan.addDefaultRoute}
                    onCheckedChange={(checked) =>
                      onChange({
                        ...config,
                        wan: { ...config.wan, addDefaultRoute: checked },
                      })
                    }
                  />
                </div>
                {config.wan.mode !== "static-p2p" && (
                  <div className="flex items-center justify-between rounded-md border p-3">
                    <Label className="text-xs">Use Peer DNS</Label>
                    <Switch
                      disabled={!config.wan.enabled}
                      checked={config.wan.usePeerDns}
                      onCheckedChange={(checked) =>
                        onChange({
                          ...config,
                          wan: { ...config.wan, usePeerDns: checked },
                        })
                      }
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* BRIDGE & PORTS TAB */}
        <TabsContent value="bridge">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">
                Bridge & Pemetaan Port Fisik
              </CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="toggle-bridge" className="text-xs">
                  Aktifkan
                </Label>
                <Switch
                  id="toggle-bridge"
                  checked={config.bridge.enabled}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      bridge: { ...config.bridge, enabled: checked },
                    })
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {config.bridge.bridges.map((br, idx) => (
                <div key={idx} className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="grid flex-1 gap-3 md:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Nama Bridge</Label>
                        <Input
                          disabled={!config.bridge.enabled}
                          value={br.name}
                          onChange={(e) => {
                            const updated = [...config.bridge.bridges];
                            updated[idx] = { ...br, name: e.target.value };
                            onChange({
                              ...config,
                              bridge: { ...config.bridge, bridges: updated },
                            });
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Komentar</Label>
                        <Input
                          disabled={!config.bridge.enabled}
                          value={br.comment || ""}
                          onChange={(e) => {
                            const updated = [...config.bridge.bridges];
                            updated[idx] = { ...br, comment: e.target.value };
                            onChange({
                              ...config,
                              bridge: { ...config.bridge, bridges: updated },
                            });
                          }}
                          placeholder="Bridge Hotspot"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={!config.bridge.enabled}
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        const updated = config.bridge.bridges.filter(
                          (_, i) => i !== idx,
                        );
                        onChange({
                          ...config,
                          bridge: { ...config.bridge, bridges: updated },
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs">Anggota Port Fisik</Label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                      {physicalInterfaces.map((iface) => {
                        const checked = br.ports.includes(iface.name);
                        const isMgmt = iface.name === mgmtIface;
                        return (
                          <label
                            key={iface.name}
                            className={`flex cursor-pointer items-center justify-between rounded-md border px-2.5 py-2 text-xs transition-colors ${
                              checked
                                ? "border-primary bg-primary/5"
                                : "hover:bg-muted/50"
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <input
                                type="checkbox"
                                disabled={!config.bridge.enabled}
                                checked={checked}
                                onChange={(e) => {
                                  const nextPorts = e.target.checked
                                    ? [...br.ports, iface.name]
                                    : br.ports.filter((p) => p !== iface.name);
                                  const updated = [...config.bridge.bridges];
                                  updated[idx] = { ...br, ports: nextPorts };
                                  onChange({
                                    ...config,
                                    bridge: {
                                      ...config.bridge,
                                      bridges: updated,
                                    },
                                  });
                                }}
                              />
                              <span className="font-medium">{iface.name}</span>
                            </span>
                            {isMgmt ? (
                              <Badge
                                variant="destructive"
                                className="px-1 py-0 text-[10px]"
                              >
                                Mgmt
                              </Badge>
                            ) : iface.running ? (
                              <Badge
                                variant="secondary"
                                className="px-1 py-0 text-[10px]"
                              >
                                Up
                              </Badge>
                            ) : null}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!config.bridge.enabled}
                onClick={() => {
                  const nextNum = config.bridge.bridges.length + 1;
                  onChange({
                    ...config,
                    bridge: {
                      ...config.bridge,
                      bridges: [
                        ...config.bridge.bridges,
                        {
                          name: `bridge-lan${nextNum}`,
                          ports: [],
                          comment: "",
                        },
                      ],
                    },
                  });
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Tambah Bridge
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* P2P STATIC (/30) TAB */}
        <TabsContent value="p2p">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">
                Point-to-Point Static (/30) Downlink & Route
              </CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="toggle-p2p" className="text-xs">
                  Aktifkan
                </Label>
                <Switch
                  id="toggle-p2p"
                  checked={config.p2p.enabled}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      p2p: { ...config.p2p, enabled: checked },
                    })
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {config.p2p.links.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Belum ada link P2P tambahan. Klik tombol di bawah untuk
                  menambahkan link PTP `/30` ke radio/router cabang.
                </p>
              ) : (
                config.p2p.links.map((link, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-lg border p-4 md:grid-cols-3"
                  >
                    <div className="space-y-1">
                      <Label className="text-xs">Nama Link</Label>
                      <Input
                        disabled={!config.p2p.enabled}
                        value={link.name}
                        onChange={(e) => {
                          const links = [...config.p2p.links];
                          links[idx] = { ...link, name: e.target.value };
                          onChange({ ...config, p2p: { ...config.p2p, links } });
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Interface</Label>
                      <Select
                        disabled={!config.p2p.enabled}
                        value={link.interface}
                        onValueChange={(value) => {
                          const links = [...config.p2p.links];
                          links[idx] = { ...link, interface: value };
                          onChange({ ...config, p2p: { ...config.p2p, links } });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {targetInterfaces.map((name) => (
                            <SelectItem key={name} value={name}>
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">IP Address (/30)</Label>
                      <Input
                        disabled={!config.p2p.enabled}
                        value={link.address}
                        onChange={(e) => {
                          const links = [...config.p2p.links];
                          links[idx] = { ...link, address: e.target.value };
                          onChange({ ...config, p2p: { ...config.p2p, links } });
                        }}
                        placeholder="10.255.0.1/30"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Remote Network (Opsional)
                      </Label>
                      <Input
                        disabled={!config.p2p.enabled}
                        value={link.remoteNetwork || ""}
                        onChange={(e) => {
                          const links = [...config.p2p.links];
                          links[idx] = {
                            ...link,
                            remoteNetwork: e.target.value,
                          };
                          onChange({ ...config, p2p: { ...config.p2p, links } });
                        }}
                        placeholder="192.168.50.0/24"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Gateway Lawan (Opsional)</Label>
                      <Input
                        disabled={!config.p2p.enabled}
                        value={link.gateway || ""}
                        onChange={(e) => {
                          const links = [...config.p2p.links];
                          links[idx] = { ...link, gateway: e.target.value };
                          onChange({ ...config, p2p: { ...config.p2p, links } });
                        }}
                        placeholder="10.255.0.2"
                      />
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Komentar</Label>
                        <Input
                          disabled={!config.p2p.enabled}
                          value={link.comment || ""}
                          onChange={(e) => {
                            const links = [...config.p2p.links];
                            links[idx] = { ...link, comment: e.target.value };
                            onChange({
                              ...config,
                              p2p: { ...config.p2p, links },
                            });
                          }}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={!config.p2p.enabled}
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          const links = config.p2p.links.filter(
                            (_, i) => i !== idx,
                          );
                          onChange({ ...config, p2p: { ...config.p2p, links } });
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!config.p2p.enabled}
                onClick={() => {
                  const idx = config.p2p.links.length + 1;
                  onChange({
                    ...config,
                    p2p: {
                      ...config.p2p,
                      links: [
                        ...config.p2p.links,
                        {
                          name: `p2p-link-${idx}`,
                          interface:
                            physicalInterfaces[0]?.name || "ether2",
                          address: `10.255.${idx}.1/30`,
                          comment: `P2P Link ${idx}`,
                        },
                      ],
                    },
                  });
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Tambah Link P2P (/30)
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* HOTSPOT VOUCHER TAB */}
        <TabsContent value="hotspot">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">
                Hotspot Server & Voucher Setup
              </CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="toggle-hotspot" className="text-xs">
                  Aktifkan
                </Label>
                <Switch
                  id="toggle-hotspot"
                  checked={config.hotspot.enabled}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      hotspot: { ...config.hotspot, enabled: checked },
                    })
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Interface / Bridge Target</Label>
                  <Select
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.interface}
                    onValueChange={(value) =>
                      onChange({
                        ...config,
                        hotspot: { ...config.hotspot, interface: value },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {targetInterfaces.map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>IP Gateway Hotspot (CIDR)</Label>
                  <div className="flex gap-2">
                    <Input
                      disabled={!config.hotspot.enabled}
                      value={config.hotspot.addressCidr}
                      onChange={(e) => {
                        const cidr = e.target.value;
                        const suggested = suggestPoolRange(cidr);
                        onChange({
                          ...config,
                          hotspot: {
                            ...config.hotspot,
                            addressCidr: cidr,
                            ...(suggested ? { poolRange: suggested } : {}),
                          },
                        });
                      }}
                      placeholder="10.10.10.1/24"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!config.hotspot.enabled}
                      title="Generate ulang IP Pool dari CIDR"
                      onClick={() => {
                        const suggested = suggestPoolRange(
                          config.hotspot.addressCidr,
                        );
                        if (suggested) {
                          onChange({
                            ...config,
                            hotspot: {
                              ...config.hotspot,
                              poolRange: suggested,
                            },
                          });
                        }
                      }}
                    >
                      <Wand2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Nama IP Pool</Label>
                  <Input
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.poolName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        hotspot: { ...config.hotspot, poolName: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Range IP Pool</Label>
                  <Input
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.poolRange}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        hotspot: {
                          ...config.hotspot,
                          poolRange: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nama Hotspot Server</Label>
                  <Input
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.serverName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        hotspot: {
                          ...config.hotspot,
                          serverName: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>DNS Name Login Page</Label>
                  <Input
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.dnsName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        hotspot: { ...config.hotspot, dnsName: e.target.value },
                      })
                    }
                    placeholder="hotspot.net"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nama Hotspot Profile</Label>
                  <Input
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.profileName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        hotspot: {
                          ...config.hotspot,
                          profileName: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Login By Methods</Label>
                  <Input
                    disabled={!config.hotspot.enabled}
                    value={config.hotspot.loginBy}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        hotspot: { ...config.hotspot, loginBy: e.target.value },
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">
                    Setup DHCP Server Otomatis
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Buat DHCP Server & Network agar perangkat pelanggan langsung
                    mendapat IP
                  </p>
                </div>
                <Switch
                  disabled={!config.hotspot.enabled}
                  checked={config.hotspot.setupDhcpServer}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      hotspot: { ...config.hotspot, setupDhcpServer: checked },
                    })
                  }
                />
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      Paket User Profile Voucher Awal (Opsional)
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Profil kecepatan dasar untuk langsung dipakai generate
                      voucher
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!config.hotspot.enabled}
                    onClick={() =>
                      onChange({
                        ...config,
                        hotspot: {
                          ...config.hotspot,
                          defaultUserProfiles: [
                            ...config.hotspot.defaultUserProfiles,
                            {
                              name: `Voucher-${
                                config.hotspot.defaultUserProfiles.length + 1
                              }`,
                              sharedUsers: "1",
                              rateLimit: "2M/3M",
                              sessionTimeout: "1h",
                            },
                          ],
                        },
                      })
                    }
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Tambah Profil
                  </Button>
                </div>

                {config.hotspot.defaultUserProfiles.map((up, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded border p-3 sm:grid-cols-5"
                  >
                    <Input
                      disabled={!config.hotspot.enabled}
                      value={up.name}
                      placeholder="Nama Profil"
                      onChange={(e) => {
                        const next = [...config.hotspot.defaultUserProfiles];
                        next[idx] = { ...up, name: e.target.value };
                        onChange({
                          ...config,
                          hotspot: {
                            ...config.hotspot,
                            defaultUserProfiles: next,
                          },
                        });
                      }}
                    />
                    <Input
                      disabled={!config.hotspot.enabled}
                      value={up.sharedUsers}
                      placeholder="Shared (1)"
                      onChange={(e) => {
                        const next = [...config.hotspot.defaultUserProfiles];
                        next[idx] = { ...up, sharedUsers: e.target.value };
                        onChange({
                          ...config,
                          hotspot: {
                            ...config.hotspot,
                            defaultUserProfiles: next,
                          },
                        });
                      }}
                    />
                    <Input
                      disabled={!config.hotspot.enabled}
                      value={up.rateLimit || ""}
                      placeholder="Rate (2M/3M)"
                      onChange={(e) => {
                        const next = [...config.hotspot.defaultUserProfiles];
                        next[idx] = { ...up, rateLimit: e.target.value };
                        onChange({
                          ...config,
                          hotspot: {
                            ...config.hotspot,
                            defaultUserProfiles: next,
                          },
                        });
                      }}
                    />
                    <Input
                      disabled={!config.hotspot.enabled}
                      value={up.sessionTimeout || ""}
                      placeholder="Durasi (1h)"
                      onChange={(e) => {
                        const next = [...config.hotspot.defaultUserProfiles];
                        next[idx] = { ...up, sessionTimeout: e.target.value };
                        onChange({
                          ...config,
                          hotspot: {
                            ...config.hotspot,
                            defaultUserProfiles: next,
                          },
                        });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={!config.hotspot.enabled}
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        const next =
                          config.hotspot.defaultUserProfiles.filter(
                            (_, i) => i !== idx,
                          );
                        onChange({
                          ...config,
                          hotspot: {
                            ...config.hotspot,
                            defaultUserProfiles: next,
                          },
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PPPOE SERVER TAB */}
        <TabsContent value="pppoe">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">
                PPPoE Server (Pelanggan Rumahan)
              </CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="toggle-pppoe" className="text-xs">
                  Aktifkan
                </Label>
                <Switch
                  id="toggle-pppoe"
                  checked={config.pppoeServer.enabled}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...config,
                      pppoeServer: { ...config.pppoeServer, enabled: checked },
                    })
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Interface / Bridge Target</Label>
                  <Select
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.interface}
                    onValueChange={(value) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          interface: value,
                        },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {targetInterfaces.map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Service Name</Label>
                  <Input
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.serviceName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          serviceName: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Local Address (Gateway PPPoE)</Label>
                  <Input
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.localAddress}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          localAddress: e.target.value,
                        },
                      })
                    }
                    placeholder="10.20.20.1"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Default Profile Name</Label>
                  <Input
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.defaultProfileName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          defaultProfileName: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nama IP Pool PPPoE</Label>
                  <Input
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.poolName}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          poolName: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Range IP Pool PPPoE</Label>
                  <Input
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.poolRange}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          poolRange: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>DNS Servers</Label>
                  <Input
                    disabled={!config.pppoeServer.enabled}
                    value={config.pppoeServer.dnsServers}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          dnsServers: e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="flex items-center justify-between rounded-md border p-3">
                  <div>
                    <p className="text-sm font-medium">One Session Per Host</p>
                    <p className="text-xs text-muted-foreground">
                      Batasi 1 sesi PPPoE per MAC address
                    </p>
                  </div>
                  <Switch
                    disabled={!config.pppoeServer.enabled}
                    checked={config.pppoeServer.oneSessionPerHost}
                    onCheckedChange={(checked) =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          oneSessionPerHost: checked,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      Profil Paket Kecepatan PPPoE
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Tambahkan paket bandwidth untuk pelanggan PPPoE
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!config.pppoeServer.enabled}
                    onClick={() =>
                      onChange({
                        ...config,
                        pppoeServer: {
                          ...config.pppoeServer,
                          profiles: [
                            ...config.pppoeServer.profiles,
                            {
                              name: `PPPoE-Paket-${
                                config.pppoeServer.profiles.length + 1
                              }`,
                              rateLimit: "10M/10M",
                              comment: "",
                            },
                          ],
                        },
                      })
                    }
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Tambah Paket
                  </Button>
                </div>

                {config.pppoeServer.profiles.map((prof, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded border p-3 sm:grid-cols-4"
                  >
                    <Input
                      disabled={!config.pppoeServer.enabled}
                      value={prof.name}
                      placeholder="Nama Profil"
                      onChange={(e) => {
                        const next = [...config.pppoeServer.profiles];
                        next[idx] = { ...prof, name: e.target.value };
                        onChange({
                          ...config,
                          pppoeServer: { ...config.pppoeServer, profiles: next },
                        });
                      }}
                    />
                    <Input
                      disabled={!config.pppoeServer.enabled}
                      value={prof.rateLimit || ""}
                      placeholder="Rate (10M/10M)"
                      onChange={(e) => {
                        const next = [...config.pppoeServer.profiles];
                        next[idx] = { ...prof, rateLimit: e.target.value };
                        onChange({
                          ...config,
                          pppoeServer: { ...config.pppoeServer, profiles: next },
                        });
                      }}
                    />
                    <Input
                      disabled={!config.pppoeServer.enabled}
                      value={prof.comment || ""}
                      placeholder="Komentar"
                      onChange={(e) => {
                        const next = [...config.pppoeServer.profiles];
                        next[idx] = { ...prof, comment: e.target.value };
                        onChange({
                          ...config,
                          pppoeServer: { ...config.pppoeServer, profiles: next },
                        });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={!config.pppoeServer.enabled}
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        const next = config.pppoeServer.profiles.filter(
                          (_, i) => i !== idx,
                        );
                        onChange({
                          ...config,
                          pppoeServer: { ...config.pppoeServer, profiles: next },
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex items-center justify-between pt-2">
        <Button type="button" variant="outline" onClick={onBack}>
          Kembali ke Template
        </Button>
        <Button type="button" onClick={onNext}>
          Preview & Review Script
        </Button>
      </div>

      {/* Save Custom Template Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent>
          <form onSubmit={handleSaveTemplateSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Simpan sebagai Custom Template</DialogTitle>
              <DialogDescription>
                Konfigurasi saat ini akan disimpan untuk digunakan ulang nanti.
                Demi keamanan, password PPPoE Client tidak ikut disimpan.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-name">Nama Template</Label>
                <Input
                  id="tpl-name"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Contoh: Setup Tower RT/RW Net"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-category">Kategori</Label>
                <Select
                  value={tplCategory}
                  onValueChange={(v) =>
                    setTplCategory(v as SetupTemplateCategory)
                  }
                >
                  <SelectTrigger id="tpl-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Custom</SelectItem>
                    <SelectItem value="hotspot">Hotspot</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                    <SelectItem value="p2p">P2P</SelectItem>
                    <SelectItem value="bridge">Bridge</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-desc">Deskripsi (Opsional)</Label>
                <Textarea
                  id="tpl-desc"
                  rows={3}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  placeholder="Catatan singkat fungsi template ini..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSaveDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={savingTpl}>
                {savingTpl && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Simpan Template
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
