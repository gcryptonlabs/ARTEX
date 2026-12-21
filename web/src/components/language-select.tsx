"use client";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LOCALES, locale, setLocale, t } from "@/i18n";
import { cn } from "@/lib/utils";

export function LanguageSelect({ className }: { className?: string }) {
  return (
    <Select
      value={locale}
      onValueChange={(value) => {
        const selected = LOCALES.find((item) => item.code === value);
        if (selected) setLocale(selected.code);
      }}
    >
      <SelectTrigger size="sm" className={cn("text-xs", className)} aria-label={t("Language")}>
        <SelectValue placeholder={t("Language")} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {LOCALES.map(({ code, label }) => (
            <SelectItem key={code} className="text-xs" value={code}>
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
