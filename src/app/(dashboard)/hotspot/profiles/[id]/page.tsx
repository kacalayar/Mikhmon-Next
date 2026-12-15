"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormSkeleton } from "@/components/ui/page-skeleton";
import {
  ProfileForm,
  type ProfileFormValues,
} from "@/components/hotspot/profile-form";
import { parseProfileOnLogin } from "@/lib/mikhmon-scripts";
import type { HotspotUserProfile } from "@/types/routeros";

export default function EditProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [initialValues, setInitialValues] =
    useState<Partial<ProfileFormValues> | null>(null);

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch("/api/hotspot/profiles");
        const data = await res.json();
        if (data.success) {
          const decodedId = decodeURIComponent(id);
          const found = (data.data as HotspotUserProfile[]).find(
            (p) => p[".id"] === decodedId,
          );
          if (!found) {
            toast.error("Profile not found");
            router.push("/hotspot/profiles");
            return;
          }
          const parsed = parseProfileOnLogin(found["on-login"]);
          setInitialValues({
            name: found.name,
            addressPool: found["address-pool"] || "none",
            sharedUsers: found["shared-users"] || "1",
            rateLimit: found["rate-limit"] || "",
            sessionTimeout: found["session-timeout"] || "",
            idleTimeout: found["idle-timeout"] || "",
            keepaliveTimeout: found["keepalive-timeout"] || "",
            expmode: parsed.expMode,
            validity: parsed.validity,
            price: parsed.price,
            sellingPrice: parsed.sellingPrice,
            lockUser: parsed.lockUser,
          });
        }
      } catch {
        toast.error("Failed to load profile");
      } finally {
        setLoading(false);
      }
    }
    void loadProfile();
  }, [id, router]);

  if (loading) return <FormSkeleton />;
  if (!initialValues) return null;

  return (
    <ProfileForm
      title={`Edit User Profile: ${initialValues.name}`}
      profileId={decodeURIComponent(id)}
      initialValues={initialValues}
    />
  );
}
