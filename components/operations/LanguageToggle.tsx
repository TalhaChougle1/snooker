"use client";

import type { Locale } from "@/lib/i18n/dictionaries";
import { useLanguage } from "./LanguageProvider";

export default function LanguageToggle() {
  const { locale, setLocale, t } = useLanguage();
  function change(next: Locale) {
    setLocale(next);
  }
  return (
    <label className="flex items-center gap-2 text-xs text-text-secondary">
      <span>{t("language")}</span>
      <select aria-label="Language" value={locale} onChange={e => change(e.target.value as Locale)} className="felt-input px-2 py-1.5">
        <option value="en">English</option>
        <option value="hi">हिन्दी</option>
      </select>
    </label>
  );
}
