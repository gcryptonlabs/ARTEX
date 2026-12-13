import { redirect } from "next/navigation";

import { t } from "@/i18n";

export default function Home() {
  // Next exports redirect() as a bare error shell without lang or title.
  // Give the static preview a localized document and a no-script fallback.
  if (process.env.NEXT_PUBLIC_MOCK === "1") {
    return (
      <>
        <meta httpEquiv="refresh" content="0;url=/function/tasks/" />
        <a href="/function/tasks/">{t("Tasks")}</a>
      </>
    );
  }
  redirect("/function/tasks");
  return <>{t("Coming Soon")}</>;
}
