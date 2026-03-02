import { AppShell, AppShellHeader, AppShellMain } from "@mantine/core";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import NextTopLoader from "nextjs-toploader";
import { SiteHeader } from "@/app/SiteHeader";
import { AuthProvider } from "@/modules/auth/auth-context";
import { AppThemeProvider } from "@/shared/ui/theme/AppThemeProvider";
import { routing } from "@/i18n/routing";

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <AppThemeProvider>
        <NextTopLoader color="#f08c00" showSpinner={false} />
        <AuthProvider>
          <AppShell header={{ height: 60 }} padding="md">
            <AppShellHeader>
              <SiteHeader />
            </AppShellHeader>
            <AppShellMain>{children}</AppShellMain>
          </AppShell>
        </AuthProvider>
      </AppThemeProvider>
    </NextIntlClientProvider>
  );
}
