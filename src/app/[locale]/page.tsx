"use client";

import { Button, Group } from "@mantine/core";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AppShell } from "../AppShell";

export default function Home() {
  const t = useTranslations("HomePage");

  return (
    <AppShell
      title={t("title")}
      description={t("description")}
    >
      <Group mt="md">
        <Button component={Link} href="/recipes">
          {t("browseAllRecipes")}
        </Button>
      </Group>
    </AppShell>
  );
}
