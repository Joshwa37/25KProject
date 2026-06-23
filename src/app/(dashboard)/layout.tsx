import SideNavBar from "@/components/SideNavBar";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="bg-surface-container-lowest text-on-surface font-body-md text-body-md antialiased h-screen w-full flex overflow-hidden selection:bg-primary/30 selection:text-primary">
      {/* Ambient Background Lighting */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden flex justify-center items-center">
        <div className="w-[80vw] h-[819px] bg-primary/5 rounded-full blur-[120px] opacity-30 mix-blend-screen transform -translate-y-1/4"></div>
      </div>

      {/* Side Navigation Bar */}
      <SideNavBar />

      {/* Main Content Pane */}
      <main className="flex-1 ml-64 overflow-y-auto h-full z-10 relative scroll-smooth">
        <div className="max-w-container-max mx-auto p-margin-desktop space-y-12">
          {children}
        </div>
      </main>
    </div>
  );
}
