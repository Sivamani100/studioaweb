import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";

export const metadata: Metadata = {
  title: "Studio A Architectures | Attendance Console",
  description: "Studio A Architectures — attendance, shifts, leave, and payroll console",
  icons: {
    icon: "/studio-a-mark.png",
  },
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    localStorage.setItem("gw-theme", "light");
    document.documentElement.setAttribute("data-theme", "light");
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
