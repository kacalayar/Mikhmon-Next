"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  Users,
  Trash2,
  Lock,
  Unlock,
  Printer,
  QrCode,
  Bluetooth,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  printVouchers,
  printVouchersBluetooth,
  VoucherData,
} from "@/components/print";
import {
  parseProfileOnLogin,
  formatUsersAsCsv,
  formatUsersAsScript,
} from "@/lib/mikhmon-scripts";
import Link from "next/link";

import type { HotspotUser, HotspotUserProfile } from "@/types/routeros";

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return "-";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Convert HotspotUser to VoucherData using profile metadata & router settings
function userToVoucher(
  user: HotspotUser,
  profileMap: Map<string, HotspotUserProfile>,
  dnsName: string,
  currency: string,
): VoucherData {
  const prof = profileMap.get(user.profile);
  const meta = parseProfileOnLogin(prof?.["on-login"]);
  const rawPrice = meta.sellingPrice || meta.price;
  const formattedPrice = rawPrice
    ? `${currency} ${Number(rawPrice).toLocaleString()}`
    : undefined;

  return {
    username: user.name,
    password: user.password,
    profile: user.profile,
    validity: meta.validity || undefined,
    timeLimit: user["limit-uptime"],
    dataLimit: user["limit-bytes-total"]
      ? formatBytes(parseInt(user["limit-bytes-total"]))
      : undefined,
    price: formattedPrice,
    server: user.server || user.comment,
    loginUrl: dnsName
      ? `http://${dnsName}/login?username=${encodeURIComponent(user.name)}&password=${encodeURIComponent(user.password || "")}`
      : undefined,
  };
}

export default function HotspotUsersPage() {
  const [users, setUsers] = useState<HotspotUser[]>([]);
  const [profiles, setProfiles] = useState<HotspotUserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProfile, setSelectedProfile] = useState("all");
  const [selectedComment, setSelectedComment] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [routerName, setRouterName] = useState<string>("");
  const [dnsName, setDnsName] = useState<string>("");
  const [currency, setCurrency] = useState<string>("Rp");

  const profileMap = useMemo(() => {
    const map = new Map<string, HotspotUserProfile>();
    profiles.forEach((p) => map.set(p.name, p));
    return map;
  }, [profiles]);

  const refreshUsers = useCallback(async () => {
    try {
      let url = "/api/hotspot/users";
      if (selectedProfile !== "all") {
        url += `?profile=${selectedProfile}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setUsers(data.data);
      }
    } catch (error) {
      console.error("Failed to refresh users:", error);
    }
  }, [selectedProfile]);

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const [usersRes, profilesRes, dashboardRes] = await Promise.all([
          fetch("/api/hotspot/users"),
          fetch("/api/hotspot/profiles"),
          fetch("/api/dashboard"),
        ]);

        const [usersData, profilesData, dashboardData] = await Promise.all([
          usersRes.json(),
          profilesRes.json(),
          dashboardRes.json(),
        ]);

        if (isMounted) {
          if (usersData.success) {
            setUsers(usersData.data);
          }
          if (profilesData.success) {
            setProfiles(profilesData.data);
          }
          if (dashboardData.success && dashboardData.data?.identity) {
            setRouterName(
              dashboardData.data.hotspotName || dashboardData.data.identity,
            );
            setDnsName(dashboardData.data.dnsName || "");
            setCurrency(dashboardData.data.currency || "Rp");
          }
          setLoading(false);
        }
      } catch (error) {
        console.error("Failed to fetch data:", error);
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleDeleteUser = useCallback(
    async (id: string, name: string) => {
      if (!confirm(`Are you sure to delete username (${name})?`)) return;

      try {
        const res = await fetch(`/api/hotspot/users?id=${id}`, {
          method: "DELETE",
        });
        const data = await res.json();

        if (data.success) {
          toast.success("User deleted");
          refreshUsers();
        } else {
          toast.error(data.error || "Failed to delete user");
        }
      } catch (error) {
        console.error("Failed to delete user:", error);
        toast.error("Failed to delete user");
      }
    },
    [refreshUsers],
  );

  const handleToggleUser = useCallback(
    async (id: string, currentStatus: string) => {
      try {
        const action = currentStatus === "true" ? "enable" : "disable";
        const res = await fetch("/api/hotspot/users", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action }),
        });
        const data = await res.json();

        if (data.success) {
          toast.success(data.message);
          refreshUsers();
        } else {
          toast.error(data.error || "Action failed");
        }
      } catch (error) {
        console.error("Action failed:", error);
        toast.error("Action failed");
      }
    },
    [refreshUsers],
  );

  // Handle print single user - directly opens browser print dialog
  const handlePrintUser = useCallback(
    (user: HotspotUser, withQr: boolean) => {
      printVouchers([userToVoucher(user, profileMap, dnsName, currency)], {
        routerName,
        dnsName,
        showQr: withQr,
      });
    },
    [routerName, dnsName, currency, profileMap],
  );

  // Get unique comments from users
  const comments = useMemo(() => {
    const commentSet = new Set<string>();
    users.forEach((user) => {
      if (user.comment && user.comment.trim()) {
        commentSet.add(user.comment);
      }
    });
    return Array.from(commentSet);
  }, [users]);

  // Filter users by selected comment
  const filteredUsers = useMemo(() => {
    if (selectedComment === "all") return users;
    return users.filter((user) => user.comment === selectedComment);
  }, [users, selectedComment]);

  const selectedUsers = useMemo(
    () => filteredUsers.filter((u) => selectedIds.has(u[".id"])),
    [filteredUsers, selectedIds],
  );

  const allFilteredSelected =
    filteredUsers.length > 0 && selectedUsers.length === filteredUsers.length;
  const someFilteredSelected =
    selectedUsers.length > 0 && selectedUsers.length < filteredUsers.length;

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (
        filteredUsers.length > 0 &&
        filteredUsers.every((u) => next.has(u[".id"]))
      ) {
        filteredUsers.forEach((u) => next.delete(u[".id"]));
      } else {
        filteredUsers.forEach((u) => next.add(u[".id"]));
      }
      return next;
    });
  }, [filteredUsers]);

  const toggleSelectOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Handle bulk print - directly opens browser print dialog
  const handleBulkPrint = useCallback(
    (withQr: boolean) => {
      const targetUsers =
        selectedUsers.length > 0 ? selectedUsers : filteredUsers;
      if (targetUsers.length === 0) {
        toast.warning("No users to print");
        return;
      }
      printVouchers(
        targetUsers.map((u) =>
          userToVoucher(u, profileMap, dnsName, currency),
        ),
        {
          routerName,
          dnsName,
          showQr: withQr,
        },
      );
    },
    [selectedUsers, filteredUsers, routerName, dnsName, currency, profileMap],
  );

  const handleBulkStatus = useCallback(
    async (action: "enable" | "disable") => {
      if (selectedUsers.length === 0) return;
      setBulkLoading(true);
      const toastId = toast.loading(
        `${action === "enable" ? "Enabling" : "Disabling"} ${selectedUsers.length} users...`,
      );
      try {
        const res = await fetch("/api/hotspot/users", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ids: selectedUsers.map((u) => u[".id"]),
            action,
          }),
        });
        const data = await res.json();
        if (data.success) {
          toast.success(data.message, { id: toastId });
          setSelectedIds(new Set());
          refreshUsers();
        } else {
          toast.error(data.error || "Bulk action failed", { id: toastId });
        }
      } catch {
        toast.error("Bulk action failed", { id: toastId });
      } finally {
        setBulkLoading(false);
      }
    },
    [selectedUsers, refreshUsers],
  );

  const handleBulkDeleteSelected = useCallback(async () => {
    if (selectedUsers.length === 0) return;
    if (!confirm(`Delete ${selectedUsers.length} selected users?`)) return;
    setBulkLoading(true);
    const toastId = toast.loading(
      `Deleting ${selectedUsers.length} selected users...`,
    );
    try {
      const res = await fetch("/api/hotspot/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedUsers.map((u) => u[".id"]) }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || "Selected users deleted", {
          id: toastId,
        });
        setSelectedIds(new Set());
        refreshUsers();
      } else {
        toast.error(data.error || "Failed to delete selected users", {
          id: toastId,
        });
      }
    } catch {
      toast.error("Failed to delete selected users", { id: toastId });
    } finally {
      setBulkLoading(false);
    }
  }, [selectedUsers, refreshUsers]);

  const handleDeleteByComment = useCallback(async () => {
    if (selectedComment === "all") {
      toast.warning("Select a comment first");
      return;
    }
    if (!confirm(`Delete all users with comment "${selectedComment}"?`)) return;
    const toastId = toast.loading(
      `Deleting batch "${selectedComment}"...`,
    );
    try {
      const res = await fetch(
        `/api/hotspot/users?comment=${encodeURIComponent(selectedComment)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || "Users deleted", { id: toastId });
        setSelectedComment("all");
        refreshUsers();
      } else {
        toast.error(data.error || "Failed to delete users", { id: toastId });
      }
    } catch {
      toast.error("Failed to delete users", { id: toastId });
    }
  }, [selectedComment, refreshUsers]);

  const handleDeleteExpired = useCallback(async () => {
    if (!confirm("Delete all expired hotspot users?")) return;
    const toastId = toast.loading("Removing expired users...");
    try {
      const res = await fetch("/api/hotspot/users?expired=true", {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || "Expired users removed", { id: toastId });
        refreshUsers();
      } else {
        toast.error(data.error || "Failed to remove expired users", {
          id: toastId,
        });
      }
    } catch {
      toast.error("Failed to remove expired users", { id: toastId });
    }
  }, [refreshUsers]);

  const columns: ColumnDef<HotspotUser>[] = useMemo(
    () => [
      {
        id: "select",
        enableHiding: false,
        header: () => (
          <div className="flex items-center justify-center">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              ref={(el) => {
                if (el) el.indeterminate = someFilteredSelected;
              }}
              onChange={toggleSelectAll}
              aria-label="Select all users"
              className="h-4 w-4 cursor-pointer accent-primary"
            />
          </div>
        ),
        cell: ({ row }) => {
          const user = row.original;
          return (
            <div className="flex items-center justify-center">
              <input
                type="checkbox"
                checked={selectedIds.has(user[".id"])}
                onChange={() => toggleSelectOne(user[".id"])}
                aria-label={`Select ${user.name}`}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-center">{filteredUsers.length}</div>,
        cell: ({ row }) => {
          const user = row.original;
          const isDisabled = user.disabled === "true";
          return (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => handleDeleteUser(user[".id"], user.name)}
                className="cursor-pointer text-destructive hover:text-destructive/80"
                title={`Remove ${user.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                onClick={() =>
                  handleToggleUser(user[".id"], user.disabled || "false")
                }
                className={`cursor-pointer ${isDisabled ? "text-warning hover:text-warning/80" : "text-foreground hover:text-foreground/80"}`}
                title={
                  isDisabled ? `Enable ${user.name}` : `Disable ${user.name}`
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
        accessorKey: "server",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Server" />
        ),
        cell: ({ row }) => row.getValue("server") || "all",
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Name" />
        ),
        cell: ({ row }) => (
          <Link
            href={`/hotspot/users/${row.original[".id"]}`}
            className="font-medium hover:underline"
          >
            {row.getValue("name")}
          </Link>
        ),
      },
      {
        id: "print",
        header: "Print",
        cell: ({ row }) => {
          const user = row.original;
          return (
            <div className="flex gap-2">
              <button
                onClick={() => handlePrintUser(user, false)}
                className="cursor-pointer hover:text-primary"
                title={`Print ${user.name}`}
              >
                <Printer className="h-4 w-4" />
              </button>
              <button
                onClick={() => handlePrintUser(user, true)}
                className="cursor-pointer hover:text-primary"
                title={`Print QR ${user.name}`}
              >
                <QrCode className="h-4 w-4" />
              </button>
            </div>
          );
        },
      },
      {
        accessorKey: "profile",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Profile" />
        ),
      },
      {
        accessorKey: "mac-address",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Mac Address" />
        ),
        cell: ({ row }) => row.getValue("mac-address") || "-",
      },
      {
        accessorKey: "uptime",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Uptime" />
        ),
        cell: ({ row }) => row.getValue("uptime") || "-",
      },
      {
        accessorKey: "bytes-in",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Bytes In"
            className="text-right"
          />
        ),
        cell: ({ row }) => (
          <div className="text-right">
            {formatBytes(parseInt(row.getValue("bytes-in")) || 0)}
          </div>
        ),
      },
      {
        accessorKey: "bytes-out",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Bytes Out"
            className="text-right"
          />
        ),
        cell: ({ row }) => (
          <div className="text-right">
            {formatBytes(parseInt(row.getValue("bytes-out")) || 0)}
          </div>
        ),
      },
      {
        accessorKey: "comment",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Comment" />
        ),
        cell: ({ row }) => row.getValue("comment") || "-",
      },
    ],
    [
      filteredUsers.length,
      allFilteredSelected,
      someFilteredSelected,
      selectedIds,
      toggleSelectAll,
      toggleSelectOne,
      handleDeleteUser,
      handleToggleUser,
      handlePrintUser,
    ],
  );

  if (loading) {
    return <PageSkeleton rows={8} columns={6} />;
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      <Card className="flex flex-col overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            <span>Users</span>
            <span className="text-sm font-normal text-muted-foreground">
              |{" "}
              <Link href="/hotspot/users/add" className="hover:underline">
                Add
              </Link>
              {" | "}
              <Link href="/hotspot/users/generate" className="hover:underline">
                Generate
              </Link>
              {" | "}
              <button
                onClick={() => {
                  if (filteredUsers.length === 0) {
                    toast.warning("No users to export");
                    return;
                  }
                  const date = new Date().toISOString().split("T")[0];
                  downloadTextFile(
                    formatUsersAsScript(filteredUsers),
                    `export-user-hotspot-${date}.rsc`,
                    "text/plain;charset=utf-8",
                  );
                  toast.success(
                    `Exported ${filteredUsers.length} users to .rsc`,
                  );
                }}
                className="cursor-pointer hover:underline"
              >
                Script
              </button>
              {" | "}
              <button
                onClick={() => {
                  if (filteredUsers.length === 0) {
                    toast.warning("No users to export");
                    return;
                  }
                  const date = new Date().toISOString().split("T")[0];
                  downloadTextFile(
                    formatUsersAsCsv(filteredUsers),
                    `export-user-hotspot-${date}.csv`,
                    "text/csv;charset=utf-8",
                  );
                  toast.success(
                    `Exported ${filteredUsers.length} users to .csv`,
                  );
                }}
                className="cursor-pointer hover:underline"
              >
                CSV
              </button>
              {" | "}
              <button
                onClick={handleDeleteExpired}
                className="cursor-pointer text-destructive hover:underline"
              >
                Remove Expired
              </button>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Select
                  value={selectedProfile}
                  onValueChange={setSelectedProfile}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Profile" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Show All</SelectItem>
                    {profiles.map((profile) => (
                      <SelectItem key={profile[".id"]} value={profile.name}>
                        {profile.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Select
                  value={selectedComment}
                  onValueChange={setSelectedComment}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Comment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Comments</SelectItem>
                    {comments.map((comment, idx) => (
                      <SelectItem key={idx} value={comment}>
                        {comment}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => handleBulkPrint(false)}
                  variant="default"
                  size="sm"
                >
                  <Printer className="mr-1 h-4 w-4" />
                  Print
                </Button>
                <Button
                  onClick={() => handleBulkPrint(true)}
                  variant="default"
                  size="sm"
                >
                  <QrCode className="mr-1 h-4 w-4" />
                  QR
                </Button>
                <Button
                  onClick={() => {
                    const targetUsers =
                      selectedUsers.length > 0 ? selectedUsers : filteredUsers;
                    if (targetUsers.length === 0) {
                      toast.warning("No users to print");
                      return;
                    }
                    printVouchersBluetooth(
                      targetUsers.map((u) =>
                        userToVoucher(u, profileMap, dnsName, currency),
                      ),
                      { routerName, dnsName },
                    );
                  }}
                  variant="outline"
                  size="sm"
                >
                  <Bluetooth className="mr-1 h-4 w-4" />
                  BT
                </Button>
                {selectedComment !== "all" && (
                  <Button
                    onClick={handleDeleteByComment}
                    variant="destructive"
                    size="sm"
                  >
                    <Trash2 className="mr-1 h-4 w-4" />
                    Delete Batch
                  </Button>
                )}
              </div>
            </div>
            {selectedUsers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm">
                <span className="font-medium">
                  {selectedUsers.length} selected
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={bulkLoading}
                  onClick={() => handleBulkStatus("enable")}
                >
                  <Unlock className="mr-1 h-3.5 w-3.5" />
                  Enable
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={bulkLoading}
                  onClick={() => handleBulkStatus("disable")}
                >
                  <Lock className="mr-1 h-3.5 w-3.5" />
                  Disable
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={bulkLoading}
                  onClick={handleBulkDeleteSelected}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Delete Selected
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedIds(new Set())}
                >
                  Clear
                </Button>
              </div>
            )}
            <DataTable
              columns={columns}
              data={filteredUsers}
              searchPlaceholder="Search users..."
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
