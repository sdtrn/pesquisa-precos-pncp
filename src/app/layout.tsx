import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pesquisa de Preços PNCP | Auditoria e Rastreabilidade (Lei nº 14.133/2021)",
  description:
    "Plataforma de pesquisa de preços em Atas de Registro de Preços do PNCP com auditoria R1–R7, análise estatística, gráficos de dispersão e exportação para Excel (.xlsx), PDF e CSV. Desenvolvido por Sérgio Dantas Torres.",
  authors: [{ name: "Sérgio Dantas Torres" }],
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: ["/favicon.svg"],
    apple: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem("pncp_theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/favicon.svg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-sky-500/25 selection:text-slate-950 dark:selection:bg-sky-400/30 dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
