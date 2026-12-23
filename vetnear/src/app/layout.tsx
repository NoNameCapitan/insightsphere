import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/manrope";
import "@fontsource-variable/source-serif-4/standard.css";
import "@fontsource-variable/source-serif-4/standard-italic.css";
import "./globals.css";
import "./theme-dark.generated.css";
import "./theme.css";
import "./motion.css";
import "./binding.css";
import "./material.css";
import { ThemeToggle } from "@/components/ThemeToggle";
import { THEME_BOOTSTRAP_SCRIPT, THEME_COLOR } from "@/lib/theme/theme";
import { t } from "@/lib/i18n";
import { SITE, websiteJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { AccountLink } from "@/components/account/AccountLink";
import { HeaderNav } from "@/components/HeaderNav";
import { SiteDrawer } from "@/components/SiteDrawer";
import { TabBar } from "@/components/TabBar";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { AtlasFeedback } from "@/components/AtlasFeedback";
import { CallLogHost } from "@/components/CallLogHost";
import { NetworkNotice } from "@/components/NetworkNotice";
import { NavProgress } from "@/components/NavProgress";
import { BrandMark, Wordmark } from "@/components/brand/Brand";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — ${t.tagline}`,
    template: `%s — ${SITE.name}`,
  },
  description: t.hero.subtitle,
  applicationName: SITE.name,
  manifest: "/manifest.webmanifest",
  keywords: [
    "вет допомога поруч",
    "ветклініка поруч",
    "цілодобова ветклініка",
    "зоомагазин поруч",
    "ветаптека",
    "грумінг",
    "притулок для тварин",
    "veterinary near me",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: SITE.locale,
    title: `${SITE.name} — ${t.tagline}`,
    description: t.hero.subtitle,
    url: SITE.url,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: `${SITE.name} — ${t.tagline}` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} — ${t.tagline}`,
    description: t.hero.subtitle,
    site: SITE.twitter,
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  // Follows the system scheme on first load; ThemeToggle updates it live.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

function Header() {
  return (
    <header className="site-header">
      <nav className="site-header__bar" aria-label="Головна навігація">
        {/* 1.61: everything beyond the main few lives in the menu on the left. */}
        <div className="site-header__start">
          <SiteDrawer />
          <Link href="/" aria-label="Ветнір — головна" className="site-header__brand" translate="no">
            <BrandMark size={34} className="site-header__mark" />
            <Wordmark className="site-header__wordmark" />
            <small aria-hidden="true">Ветеринарний<br />атлас</small>
          </Link>
        </div>
        <HeaderNav />
        <div className="flex items-center gap-0.5">
          <AccountLink className="hidden sm:inline" />
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}

const FOOTER_GROUPS: { title: string; links: [string, string][] }[] = [
  {
    title: "Знайти поруч",
    links: [
      ["/vet-clinic-near-me", "Ветклініки"],
      ["/vet-pharmacy-near-me", "Ветаптеки"],
      ["/pet-store-near-me", "Зоомагазини"],
      ["/grooming-near-me", "Грумінг"],
      ["/pet-map-kyiv", "Карта Києва"],
    ],
  },
  {
    title: "Коли терміново",
    links: [
      ["/help", "Потрібна допомога"],
      ["/emergency-vet-near-me", "Термінова ситуація"],
      ["/offline", "Телефони без мережі"],
      ["/lost-found", "Загублені / знайдені"],
      ["/kyiv-updates", "Оновлення Києва"],
    ],
  },
  {
    title: "Ветнір",
    links: [
      ["/my-pets", "Мої тварини"],
      ["/care", "Догляд і вибір тварини"],
      ["/care/adoption", "Взяти з притулку"],
      ["/saved", "Збережені місця"],
      ["/add-place", "Додати заклад"],
      ["/for-partners", "Партнерам"],
      ["/privacy", "Конфіденційність"],
      ["/terms", "Умови користування"],
    ],
  },
];

function Footer() {
  return (
    <footer className="site-footer mt-16">
      <div className="site-footer__inner py-8 text-sm">
        <nav aria-label="Розділи сайту" className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3" data-reveal-stagger>
          {FOOTER_GROUPS.map((g) => (
            <div key={g.title}>
              <p className="site-footer__heading">{g.title}</p>
              <ul className="mt-2 space-y-1.5">
                {g.links.map(([href, label]) => (
                  <li key={href}>
                    <Link className="link-quiet" href={href}>{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="site-footer__imprint">
          <p className="site-footer__wordmark" translate="no"><Wordmark title="Ветнір" /></p>
          <div><p className="font-semibold">{t.footer.madeWith}</p>
          <p className="mt-2">{t.disclaimerShort}</p>
          <p className="mt-4 text-xs">© {new Date().getFullYear()} {SITE.name}. {t.footer.rights}</p></div>
        </div>
      </div>
    </footer>
  );
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uk" data-theme="light" suppressHydrationWarning>
      <head>
        {/* Applies the saved/system theme before first paint (no flash of the wrong paper). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body>
        <JsonLd data={websiteJsonLd()} />
        <a href="#main" className="skip-link">Перейти до вмісту</a>
        <NavProgress />
        <Header />
        <NetworkNotice />
        <main id="main" tabIndex={-1}>{children}</main>
        <Footer />
        <TabBar />
        <AtlasFeedback />
        <CallLogHost />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
