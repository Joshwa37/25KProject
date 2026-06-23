import Link from "next/link";

export default function CreatorDashboardPage() {
  const transactions = [
    {
      name: "Elias Vance",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuAuGXXL1lcOt8dmfSVSKrjWV65zosC_DZw84-HdO5-BWLEx2HrLiktMPCv0m75F1euvaAyDC6RxGs9P-zJWYR-P64VfuTVpR6PAa6T3aMMRQcyyxzfeqR64SiJEKbJvyh1HP-cmnqjoFE2-wMrIWTOU2S8iL26yhPict3D5c3_ySiyWmYCAO_3fGYzfgClbJKHOEB0zwbXHAM0m3R969dGO295WLkD-S8BbJ6N2pN0QtZgQ-LcN4-JlT5APBPzATJKEGKIlyRcX3pm0",
      amount: "$0",
      tier: "Executive Producer",
      date: "Oct 30, 2026",
    },
    {
      name: "Sarah Jenkins",
      avatar: null,
      amount: "$0",
      tier: "Digital Premiere",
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
      tier: "Angel Investor",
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
          href="/paymentdonation"
          className="bg-transparent border border-outline-variant text-on-surface hover:bg-white/5 hover:border-primary transition-all duration-200 font-button-text text-button-text px-6 py-3 rounded flex items-center gap-2 group"
        >
          <span className="material-symbols-outlined group-hover:text-primary transition-colors">
            account_balance_wallet
          </span>
          Request Payout
        </Link>
      </header>

      {/* Bento Grid Content */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* Total Funds Raised */}
        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/80 backdrop-blur-[20px] border border-white/10 rounded-xl p-8 flex flex-col justify-between relative overflow-hidden group hover:border-primary/50 transition-colors duration-500">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/10 rounded-full blur-[80px] group-hover:bg-primary/20 transition-all duration-500 pointer-events-none"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">monetization_on</span>
                Total Funds Raised
              </h3>
              <span className="bg-surface-bright/50 border border-white/5 text-primary font-label-caps text-[10px] px-2 py-1 rounded">
                0% FUNDED
              </span>
            </div>
            <div className="mb-2">
              <span className="font-display-lg text-display-lg text-on-surface tracking-tight">$0</span>
            </div>
            <p className="font-body-md text-body-md text-secondary mb-8 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              0% vs Last Week
            </p>
          </div>
          <div className="relative z-10 w-full bg-surface-container-highest rounded-full h-1 overflow-hidden mt-auto">
            <div className="bg-gradient-to-r from-secondary to-primary h-full rounded-full" style={{ width: "0%" }}></div>
          </div>
        </div>

        {/* Analytics Chart Simulation */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/80 backdrop-blur-[20px] border border-white/10 rounded-xl p-8 flex flex-col relative overflow-hidden">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">bar_chart</span>
              Donation Velocity (Last 30 Days)
            </h3>
            <div className="flex gap-2">
              <button className="font-label-caps text-[10px] text-on-surface-variant hover:text-primary transition-colors px-2 py-1">
                1W
              </button>
              <button className="font-label-caps text-[10px] text-primary bg-primary/10 px-2 py-1 rounded">
                1M
              </button>
              <button className="font-label-caps text-[10px] text-on-surface-variant hover:text-primary transition-colors px-2 py-1">
                ALL
              </button>
            </div>
          </div>
          {/* Simulated Bar Chart */}
          <div className="flex-1 flex items-end justify-between gap-1 mt-4 border-b border-white/5 pb-2 min-h-[120px]">
            <div className="w-full bg-primary/20 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group">
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-surface p-1 text-[10px] hidden group-hover:block border border-white/10">
                $0
              </div>
            </div>
            <div className="w-full bg-primary/20 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group">
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-surface p-1 text-[10px] hidden group-hover:block border border-white/10">
                $0
              </div>
            </div>
            <div className="w-full bg-primary/40 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/30 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/50 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/40 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/70 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group">
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-surface p-1 text-[10px] text-primary hidden group-hover:block border border-primary/50">
                $0
              </div>
            </div>
            <div className="w-full bg-primary/60 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/40 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/20 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/30 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
            <div className="w-full bg-primary/50 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] relative group"></div>
          </div>
          <div className="flex justify-between mt-2 font-label-caps text-[10px] text-on-surface-variant">
            <span>Oct 1</span>
            <span>Oct 15</span>
            <span>Oct 30</span>
          </div>
        </div>

        {/* Demographics Breakdown */}
        <div className="col-span-12 lg:col-span-4 bg-[#1C1F26]/80 backdrop-blur-[20px] border border-white/10 rounded-xl p-8 flex flex-col">
          <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2 mb-6">
            <span className="material-symbols-outlined text-[16px]">public</span>
            Backer Demographics
          </h3>
          <div className="flex flex-col gap-6 mt-2">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="font-body-md text-on-surface text-sm">North America</span>
                <span className="font-label-caps text-primary">0%</span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-[2px]">
                <div className="bg-primary h-full rounded-full" style={{ width: "0%" }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="font-body-md text-on-surface text-sm">Europe (UK/EU)</span>
                <span className="font-label-caps text-secondary">0%</span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-[2px]">
                <div className="bg-secondary h-full rounded-full" style={{ width: "0%" }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="font-body-md text-on-surface text-sm">Asia Pacific</span>
                <span className="font-label-caps text-tertiary">0%</span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-[2px]">
                <div className="bg-tertiary h-full rounded-full" style={{ width: "0%" }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="font-body-md text-on-surface text-sm">Other Regions</span>
                <span className="font-label-caps text-on-surface-variant">0%</span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-[2px]">
                <div className="bg-outline h-full rounded-full" style={{ width: "0%" }}></div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Transactions Table */}
        <div className="col-span-12 lg:col-span-8 bg-[#1C1F26]/80 backdrop-blur-[20px] border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div className="p-6 border-b border-white/5 flex justify-between items-center bg-surface/30">
            <h3 className="font-label-caps text-label-caps text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">receipt_long</span>
              Recent Transactions
            </h3>
            <button className="font-button-text text-[12px] text-primary hover:underline">View All</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-highest/20 border-b border-white/5">
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Backer</th>
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Amount</th>
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium">Reward Tier</th>
                  <th className="p-4 font-label-caps text-[10px] text-on-surface-variant font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="font-body-md text-sm">
                {transactions.map((tx, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors group cursor-pointer"
                  >
                    <td className="p-4 flex items-center gap-3">
                      {tx.avatar ? (
                        <div className="w-8 h-8 rounded bg-surface border border-white/10 overflow-hidden shrink-0">
                          <img className="w-full h-full object-cover" alt={tx.name} src={tx.avatar} />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded bg-surface border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-on-surface-variant bg-surface-container-highest text-[10px] font-bold">
                          {tx.name === "Anonymous" ? "AL" : "SJ"}
                        </div>
                      )}
                      <Link href="/talentprofile" className="text-on-surface group-hover:text-primary transition-colors">
                        {tx.name}
                      </Link>
                    </td>
                    <td className="p-4 text-on-surface font-medium">{tx.amount}</td>
                    <td className="p-4">
                      <span
                        className={`inline-block border px-2 py-1 rounded-sm font-label-caps text-[10px] ${
                          tx.tier.includes("Producer") || tx.tier.includes("Angel")
                            ? "bg-primary/10 text-primary border-primary/20"
                            : "bg-surface-bright/50 border-white/10 text-on-surface"
                        }`}
                      >
                        {tx.tier}
                      </span>
                    </td>
                    <td className="p-4 text-on-surface-variant text-right">{tx.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
