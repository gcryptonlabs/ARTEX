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
      {synced && process.env.NEXT_PUBLIC_MOCK === "1" && (
        <div className="pointer-events-none fixed bottom-2 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border bg-background/95 px-3 py-1 text-xs shadow-sm">
          {t("Demo · Sample data only")}
        </div>
      )}
      <Toaster containerAriaLabel={synced ? t("Notifications") : undefined} />
    </>
  );
}
