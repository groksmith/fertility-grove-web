"use client";

/* The "Data file ready" email links to /settings/data (api-handoff, data export). Settings is one
   page with hash sections, and a server redirect would drop the #data, so this hops on the client. */

import { useEffect } from "react";
import { FormSkeleton } from "@/components/shared";

export default function SettingsDataPage() {
  useEffect(() => {
    window.location.replace("/settings#data");
  }, []);
  return <FormSkeleton />;
}
