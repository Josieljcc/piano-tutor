import type { ReactNode } from "react";
import { MidiProvider } from "@/components/MidiProvider";
import { MidiBar } from "@/components/MidiBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import "./globals.css";

export const metadata = {
  title: "Piano Tutor",
  description: "Local piano practice with a deterministic MIDI judge.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MidiProvider>
          <header>
            <a href="/">Piano Tutor</a>
            <div className="header-actions">
              <ThemeToggle />
              <MidiBar />
            </div>
          </header>
          {children}
        </MidiProvider>
      </body>
    </html>
  );
}
