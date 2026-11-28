"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { t, type Locale } from "@/i18n/dictionaries";

type Props = {
  children: ReactNode;
  locale?: Locale;
  /** Optional search box shown after the brand (used on the dashboard). */
  search?: ReactNode;
  headerAction?: ReactNode;
};

type HeaderProps = { locale: Locale; search?: ReactNode; headerAction?: ReactNode };

function AppHeader({ locale, search, headerAction }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-baseline gap-3">
          <span className="text-2xl font-bold tracking-tight text-brand">{t(locale, "brand")}</span>
          <span lang="hi" className="text-sm text-muted">
            साफ़ साँस
          </span>
        </Link>
        {search && (
          <div className="order-last w-full md:order-none md:max-w-sm md:flex-1">{search}</div>
        )}
        <nav
          aria-label="Main Navigation"
          className="order-last flex w-full items-center gap-6 text-sm font-bold md:order-none md:ml-auto md:w-auto"
        >
          <Link href="/" className="text-ink hover:text-brand">
            {t(locale, "tabToday")}
          </Link>
          <Link href="/community" className="text-muted hover:text-brand">
            {t(locale, "communityActionPack")}
          </Link>
        </nav>
        {headerAction && (
          <div className="ml-auto flex items-center gap-3 sm:ml-0">{headerAction}</div>
        )}
      </div>
    </header>
  );
}

function AppFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-x-3 gap-y-1 px-4 py-6 text-sm font-semibold text-muted">
        <p>{t(locale, "notMedicalAdvice")}</p>
        <p>{t(locale, "dataAttribution")}</p>
      </div>
    </footer>
  );
}

/**
 * Accessible application chrome: skip link, landmark header/footer, main slot.
 */
export function AppShell({ children, locale = "en", search, headerAction }: Props) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <div lang={locale}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-brand focus:px-4 focus:py-3 focus:text-paper"
      >
        {t(locale, "skipToContent")}
      </a>
      <AppHeader locale={locale} search={search} headerAction={headerAction} />
      <main id="main" className="mx-auto min-h-[70vh] max-w-6xl px-4 py-8">
        {children}
      </main>
      <AppFooter locale={locale} />
    </div>
  );
}
