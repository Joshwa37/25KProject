"use client";

import SideNavBar from "@/components/SideNavBar";
import { useState } from "react";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="bg-surface-container-lowest text-on-surface font-body-md text-body-md antialiased h-screen w-full flex overflow-hidden selection:bg-primary/30 selection:text-primary flex-col md:flex-row">
      {/* Ambient Background Lighting */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden flex justify-center items-center">
        <div className="w-[80vw] h-[819px] bg-primary/5 rounded-full blur-[120px] opacity-30 mix-blend-screen transform -translate-y-1/4"></div>
      </div>

      {/* Mobile Top Header */}
      <div className="flex md:hidden items-center justify-between px-margin-mobile py-4 border-b border-white/10 bg-surface/80 backdrop-blur-md sticky top-0 w-full z-30 shrink-0">
        <button
          onClick={() => setSidebarOpen(true)}
          className="text-on-surface hover:text-primary transition-colors flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-[28px]">menu</span>
        </button>
        <span className="font-button-text font-bold text-primary">Creator Hub</span>
        <div className="w-8"></div> {/* spacer */}
      </div>

      {/* Mobile Sidebar Overlay Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-sm transition-opacity"
        ></div>
      )}

      {/* Side Navigation Bar */}
      <SideNavBar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Pane */}
      <main className="flex-1 overflow-y-auto h-full z-10 relative scroll-smooth md:ml-64 w-full">
        <div className="max-w-container-max mx-auto p-4 md:p-margin-desktop space-y-12">
          {children}
        </div>
      </main>
    </div>
  );
}
