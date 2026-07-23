"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function OltConfigPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/settings/olt-config/olts");
  }, [router]);
  return null;
}
