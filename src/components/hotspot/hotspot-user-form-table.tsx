"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { HotspotUserProfile } from "@/types/routeros";

export interface HotspotServerOption {
  ".id": string;
  name: string;
}

export interface HotspotUserFormValues {
  server: string;
  name: string;
  password: string;
  profile: string;
  timeLimit: string;
  dataLimit: string;
  dataUnit: string;
  comment: string;
  macAddress?: string;
}

interface HotspotUserFormTableProps<T extends HotspotUserFormValues> {
  formData: T;
  setFormData: React.Dispatch<React.SetStateAction<T>>;
  servers: HotspotServerOption[];
  profiles: HotspotUserProfile[];
  passwordRequired?: boolean;
  autoFocusName?: boolean;
  showMacAddress?: boolean;
  timeLimitPlaceholder?: string;
}

export function HotspotUserFormTable<T extends HotspotUserFormValues>({
  formData,
  setFormData,
  servers,
  profiles,
  passwordRequired = false,
  autoFocusName = false,
  showMacAddress = false,
  timeLimitPlaceholder = "",
}: HotspotUserFormTableProps<T>) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <table className="w-full">
      <thead className="sr-only">
        <tr>
          <th scope="col">Field</th>
          <th scope="col">Value</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        <tr>
          <td className="w-36 py-3 pr-4 align-middle">Server</td>
          <td className="py-3">
            <Select
              value={formData.server}
              onValueChange={(value) =>
                setFormData({ ...formData, server: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">all</SelectItem>
                {servers.map((server) => (
                  <SelectItem key={server[".id"]} value={server.name}>
                    {server.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </td>
        </tr>
        <tr>
          <td className="py-3 pr-4 align-middle">Name</td>
          <td className="py-3">
            <Input
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              required
              autoFocus={autoFocusName}
            />
          </td>
        </tr>
        <tr>
          <td className="py-3 pr-4 align-middle">Password</td>
          <td className="py-3">
            <div className="flex gap-2">
              <Input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                required={passwordRequired}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
          </td>
        </tr>
        <tr>
          <td className="py-3 pr-4 align-middle">Profile</td>
          <td className="py-3">
            <Select
              value={formData.profile}
              onValueChange={(value) =>
                setFormData({ ...formData, profile: value })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select profile" />
              </SelectTrigger>
              <SelectContent>
                {profiles.map((profile) => (
                  <SelectItem key={profile[".id"]} value={profile.name}>
                    {profile.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </td>
        </tr>
        {showMacAddress && (
          <tr>
            <td className="py-3 pr-4 align-middle">MAC Address</td>
            <td className="py-3">
              <Input
                value={formData.macAddress || ""}
                onChange={(e) =>
                  setFormData({ ...formData, macAddress: e.target.value })
                }
                placeholder="00:00:00:00:00:00"
              />
            </td>
          </tr>
        )}
        <tr>
          <td className="py-3 pr-4 align-middle">Time Limit</td>
          <td className="py-3">
            <Input
              value={formData.timeLimit}
              onChange={(e) =>
                setFormData({ ...formData, timeLimit: e.target.value })
              }
              placeholder={timeLimitPlaceholder}
            />
          </td>
        </tr>
        <tr>
          <td className="py-3 pr-4 align-middle">Data Limit</td>
          <td className="py-3">
            <div className="flex gap-2">
              <Input
                type="number"
                min={0}
                max={9999}
                value={formData.dataLimit}
                onChange={(e) =>
                  setFormData({ ...formData, dataLimit: e.target.value })
                }
                className="flex-1"
              />
              <Select
                value={formData.dataUnit}
                onValueChange={(value) =>
                  setFormData({ ...formData, dataUnit: value })
                }
              >
                <SelectTrigger className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1048576">MB</SelectItem>
                  <SelectItem value="1073741824">GB</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </td>
        </tr>
        <tr>
          <td className="py-3 pr-4 align-middle">Comment</td>
          <td className="py-3">
            <Input
              value={formData.comment}
              onChange={(e) =>
                setFormData({ ...formData, comment: e.target.value })
              }
            />
          </td>
        </tr>
      </tbody>
    </table>
  );
}
