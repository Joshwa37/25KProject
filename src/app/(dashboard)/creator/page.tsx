import Link from "next/link";

export default function CreatorDashboardPage() {
  const transactions = [
    {
      name: "Elias Vance",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuGXXL1lcOt8dmfSVSKrjWV65zosC_DZw84-HdO5-BWLEx2HrLiktMPCv0m75F1euvaAyDC6RxGs9P-zJWYR-P64VfuTVpR6PAa6T3aMMRQcyyxzfeqR64SiJEKbJvyh1HP-cmnqjoFE2-wMrIWTOU2S8iL26yhPict3D5c3_ySiyWmYCAO_3fGYzfgClbJKHOEB0zwbXHAM0m3R969dGO295WLkD-S8BbJ6N2pN0QtZgQ-LcN4-JlT5APBPzATJKEGKIlyRcX3pm0",
      amount: "$0",
      tier: "Executive Producer",
      date: "Oct 30, 2026",
    },
    {
      name: "Sarah Jenkins",
      avatar: null,
      amount: "$0",
      tier: "Highest. Premiere",
      date: "Oct 29, 2026",
    },
    {
      name: "Marcus Thorne",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuAuNIR-CBQlRFAXF2a46mF4LkJearHqJ7aZ4PW3P6BUdx_tqESyFYHjPB1KdCAfhsdP13yLoG7VH_JRvXg1cXyRdS7qS9C6K2Wtz3_US76WsewUoC9_o74HCp7JU5QE2OUgM_MtqmHEfWPZXEaZyT0szupEJ--E3ELUeoMXdUI6W97kqfMWAsz5IuZ5KBm8Tx3jCRHIvfGwWZ5inPOhYWCVsNdvNox8kxfwtilE1rPFSClvn5gs_1O6d8DLp5J3wQMDOPGVv4vJCh36",
      amount: "$0",
      tier: "Set Visit",
      date: "Oct 29, 2026",
    },
    {
      name: "Anonymous",
      avatar: null,
      amount: "$0",
      tier: "Angel. Investor",
      date: "Oct 28, 2026",
    },
  ];

  return (
    <>
      {/* Header Area */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/5">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2">Campaign Performance</p>
          <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">Project: Neon Horizon</h1>
        </div>
        <Link
          href="/checkout"
          className="bg-transparent border border-white/10 hover:border-primary text-on-surface hover:text-primary transition-all duration-200 font-button-text text-button-text px-6 py-3 rounded flex items-center gap-2 group"
        >
          <span className="material-symbols-outlined text-[18px]">receipt_long</span>
          Request Payout
        </Link>
      </header>

      {/* Bento Grid Content */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* Total Funds Raised */}
        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col justify-between relative overflow-hidden group transition-all duration-500 min-h-[220px]">
          <div className="relative z-10 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">monetization_on</span>
                Total Funds Raised
              </h3>
              <span className="border border-primary/40 text-primary font-label-caps text-[10px] px-2 py-0.5 rounded bg-primary/5">
                0% FUNDED
              </span>
            </div>
            <div className="my-6">
              <span className="font-display-lg text-display-lg text-on-surface tracking-tight">$0</span>
            </div>
            <p className="font-body-md text-body-md text-primary flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-primary">trending_up</span>
              0% vs Last Week
            </p>
          </div>
          {/* Subtle golden wave SVG decoration at the bottom right */}
          <div className="absolute bottom-0 right-0 w-48 h-20 opacity-30 pointer-events-none z-0">
            <svg className="w-full h-full text-primary" viewBox="0 0 100 45" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0 40 C30 38, 60 15, 100 8" stroke="currentColor" strokeWidth="1.5" />
              <path d="M0 35 C30 33, 60 10, 100 3" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2 2" />
            </svg>
          </div>
        </div>

        {/* Donation Velocity (Last 30 Days) */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col relative overflow-hidden min-h-[220px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">show_chart</span>
              Donation Velocity (Last 30 Days)
            </h3>
            <div className="flex gap-2">
              <button className="font-label-caps text-[10px] text-on-surface-variant hover:text-primary transition-colors px-2 py-0.5">
                1W
              </button>
              <button className="font-label-caps text-[10px] text-primary border border-primary/50 bg-primary/5 px-2 py-0.5 rounded">
                1M
              </button>
              <button className="font-label-caps text-[10px] text-on-surface-variant hover:text-primary transition-colors px-2 py-0.5">
                ALL
              </button>
            </div>
          </div>
          
          {/* Line Chart Grid & SVG Line */}
          <div className="flex-1 flex flex-col justify-end mt-4">
            <div className="relative w-full h-24 flex items-end">
              {/* Y Axis Labels (absolute positioned on the left) */}
              <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-on-surface-variant text-[10px] font-label-caps text-left pointer-events-none z-10">
                <span>$1K</span>
                <span>$500</span>
                <span>$0</span>
              </div>
              
              {/* Chart Grid Lines & Gold Trend Line */}
              <div className="flex-grow h-full ml-10 relative">
                {/* Horizontal Grid lines */}
                <div className="absolute inset-x-0 top-0 border-t border-white/[0.05] border-dashed"></div>
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-white/[0.05] border-dashed"></div>
                <div className="absolute inset-x-0 bottom-0 border-t border-white/[0.05] border-dashed"></div>
                
                {/* Gold Flat Trend Line & Markers */}
                <div className="absolute inset-x-0 bottom-0 h-[2px] flex items-center justify-between px-2">
                  <div className="w-full h-full bg-primary relative">
                    {/* Oct 1 Node */}
                    <div className="absolute left-[5%] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                    {/* Oct 15 Node */}
                    <div className="absolute left-[50%] -translate-x-1/2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                    {/* Oct 30 Node */}
                    <div className="absolute right-[5%] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* X Axis Labels */}
            <div className="flex justify-between mt-3 pl-12 pr-4 font-label-caps text-[10px] text-on-surface-variant">
              <span>Oct 1</span>
              <span>Oct 15</span>
              <span>Oct 30</span>
            </div>
          </div>
        </div>

        {/* Backer Demographics */}
        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 flex flex-col justify-between min-h-[380px]">
          <div>
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2 mb-6">
              <span className="material-symbols-outlined text-[18px] text-primary">public</span>
              Backer Demographics
            </h3>
            
            <div className="flex flex-col gap-6 mt-4">
              <div className="border-b border-white/[0.04] pb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-body-md text-on-surface text-sm">North America</span>
                  <span className="font-label-caps text-primary">0%</span>
                </div>
                <div className="w-full bg-white/[0.05] rounded-full h-[1px]">
                  <div className="bg-primary h-full rounded-full" style={{ width: "0%" }}></div>
                </div>
              </div>
              
              <div className="border-b border-white/[0.04] pb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-body-md text-on-surface text-sm">Europe (UK/EU)</span>
                  <span className="font-label-caps text-primary">0%</span>
                </div>
                <div className="w-full bg-white/[0.05] rounded-full h-[1px]">
                  <div className="bg-primary h-full rounded-full" style={{ width: "0%" }}></div>
                </div>
              </div>
              
              <div className="border-b border-white/[0.04] pb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-body-md text-on-surface text-sm">Asia Pacific</span>
                  <span className="font-label-caps text-primary">0%</span>
                </div>
                <div className="w-full bg-white/[0.05] rounded-full h-[1px]">
                  <div className="bg-primary h-full rounded-full" style={{ width: "0%" }}></div>
                </div>
              </div>
              
              <div className="pb-2">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-body-md text-on-surface text-sm">Other Regions</span>
                  <span className="font-label-caps text-primary">0%</span>
                </div>
                <div className="w-full bg-white/[0.05] rounded-full h-[1px]">
                  <div className="bg-primary h-full rounded-full" style={{ width: "0%" }}></div>
                </div>
              </div>
            </div>
          </div>
          
          <button className="mt-8 w-full border border-primary/45 text-primary hover:text-primary hover:border-primary hover:bg-primary/5 font-button-text text-button-text py-2.5 rounded-lg active:scale-95 transition-all flex items-center justify-center gap-2">
            View Full Analytics
            <span className="material-symbols-outlined text-[16px] text-primary">arrow_outward</span>
          </button>
        </div>

        {/* Recent Transactions Table */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl flex flex-col justify-between overflow-hidden min-h-[380px]">
          <div>
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.01]">
              <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
                Recent Transactions
              </h3>
              <button className="font-button-text text-xs text-primary hover:underline hover:text-primary-container transition-colors">
                View All
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 bg-white/[0.01]">
                    <th className="p-4 pl-6 font-label-caps text-[10px] text-on-surface-variant font-medium">Backer</th>
                    <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Amount</th>
                    <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Reward Tier</th>
                    <th className="p-4 pr-6 font-label-caps text-[10px] text-on-surface-variant font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="font-body-md text-sm">
                  {transactions.map((tx, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-white/[0.03] last:border-0 hover:bg-white/[0.01] transition-colors group"
                    >
                      <td className="p-4 pl-6 flex items-center gap-3">
                        {tx.avatar ? (
                          <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0">
                            <img className="w-full h-full object-cover" alt={tx.name} src={tx.avatar} />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-lg border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-on-surface bg-white/5 text-[10px] font-bold font-label-caps">
                            {tx.name === "Anonymous" ? "AL" : "SJ"}
                          </div>
                        )}
                        <span className="text-on-surface group-hover:text-primary font-semibold transition-colors">
                          {tx.name}
                        </span>
                      </td>
                      <td className="p-4 text-on-surface font-medium">{tx.amount}</td>
                      <td className="p-4">
                        <span
                          className={`inline-block border px-2.5 py-0.5 rounded-sm font-label-caps text-[9px] ${
                            tx.tier.includes("Producer") || tx.tier.includes("Angel")
                              ? "bg-primary/10 border-primary/30 text-primary"
                              : "bg-white/5 border-white/10 text-on-surface"
                          }`}
                        >
                          {tx.tier}
                        </span>
                      </td>
                      <td className="p-4 pr-6 text-on-surface-variant text-right text-xs">{tx.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
