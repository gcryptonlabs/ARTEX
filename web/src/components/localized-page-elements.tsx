"use client";

import { Toaster } from "@/components/ui/sonner";
import { APP_CONFIG } from "@/config/app-config";
import { t } from "@/i18n";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

export function LocalizedPageElements({ initialTitle }: { initialTitle: string }) {
  // Match the static HTML on first render, then apply the browser's chosen language.
  const synced = usePreferencesStore((state) => state.isSynced);

  return (
    <>
      <title>{synced ? APP_CONFIG.meta.title : initialTitle}</title>
      <Toaster containerAriaLabel={synced ? t("Notifications") : undefined} />
    </>
  );
}
