import Link from "next/link";

export default function AdminDashboardPage() {
  const queueItems = [
    {
      title: "Neon Genesis Pitch",
      desc: "Sci-fi short film requiring $0 initial seed. Attached talent includes notable indie directors.",
      by: "Studio 42",
      time: "2h ago",
      type: "Review",
    },
    {
      title: "The Last Auteur",
      desc: "Documentary feature. Flagged for secondary identity verification on lead producer.",
      by: "E. Vance",
      time: "5h ago",
      type: "KYC Verify",
    },
    {
      title: "Midnight Sun",
      desc: "Incomplete financials submitted. Awaiting user update.",
      by: "Nordic Films",
      time: "1d ago",
      type: "Draft",
    },
  ];

  const entities = [
    {
      name: "Vanguard Media Capital",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuBbsXSYbbtK7ikIR9Tl5fVLM_81ZZAENZIByTvCAc4RT-b8-jdf35jRdJ_vjIVXq_b-_uJLSwPquUuBXQ5waS4lMQYoWWYxvuBN_jJ2dMlM7tg0IEnb-gz1KoBMlp3MUCZhzijmS7mvoqEZaOqyEngKmAgjG1kF0Uf5AAbWMj6cXzDaSh5lc4xtkrQExG5m7bmDcM4PCYf1NXbLXjecZE1VTeI4W8P4LAoSm3mQKoS3i6h5DkVX9pxtRb9TMDGb5SPEubzrL330vxmh",
      clearance: "Tier 1 Institutional",
      status: "Active",
      deployed: "$0",
    },
    {
      name: "Auteur Syndicate LLC",
      avatar: null,
      clearance: "Tier 2 Accredited",
      status: "Active",
      deployed: "$0",
    },
    {
      name: "Elena Rostova",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuDsGPgDOzS09k4ZQigLyb4PrnQ4wEAbM1s0Q2AzTCWnFCVQ0uFRjpiXFXiIgbvuTBALcIIrfx8Gz7TfG5e1xaBijVncZIF0FC0pnn7t6z2hpXpxyXvRJihx9cTZTyivv1x0VWZxV3Zsg8L2Pbvslj6wF6BSqQxBFoJYR_hd3-gXuXvw5MaEGml2SLUB37TWgGanBTYuA3JPUNzGnUIIqpRSUXsDaFPmZk-Y4o_CLQSG2AMoSn_eLSn6VSSizQEPKXtJmOACDBDEpe8v",
      clearance: "Creator / Lead",
      status: "Inactive (30d)",
      deployed: "--",
    },
    {
      name: "Unknown Entity 0x8F2...",
      avatar: "warning",
      clearance: "Unverified",
      status: "Suspended",
      deployed: "--",
    },
  ];

  return (
    <>
      {/* Header Section */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/10">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface">Platform Overview</h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-2">
            Real-time system diagnostics and institutional metrics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-2 font-label-caps text-label-caps text-on-surface-variant">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
            System Nominal
          </span>
          <span className="font-label-caps text-label-caps text-on-surface-variant bg-surface-container py-2 px-4 rounded border border-white/5">
            Last Updated: Just now
          </span>
        </div>
      </header>

      {/* Platform Analytics Bento Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {/* DAU Card */}
        <div className="bg-surface-container/60 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="flex justify-between items-start mb-4 relative z-10">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Daily Active Users</span>
            <span className="material-symbols-outlined text-primary/80">groups</span>
          </div>
          <div className="relative z-10 flex items-baseline gap-3">
            <span className="font-headline-md text-headline-md text-on-surface">0</span>
            <span className="font-label-caps text-label-caps text-[#8ab4f8] flex items-center">
              <span className="material-symbols-outlined text-[14px]">trending_up</span>
              0%
            </span>
          </div>
        </div>

        {/* Churn Card */}
        <div className="bg-surface-container/60 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-error/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="flex justify-between items-start mb-4 relative z-10">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Monthly Churn Rate</span>
            <span className="material-symbols-outlined text-on-surface-variant">person_remove</span>
          </div>
          <div className="relative z-10 flex items-baseline gap-3">
            <span className="font-headline-md text-headline-md text-on-surface">0%</span>
            <span className="font-label-caps text-label-caps text-[#8ab4f8] flex items-center">
              <span className="material-symbols-outlined text-[14px]">trending_down</span>
              0%
            </span>
          </div>
        </div>

        {/* Conversion Card */}
        <div className="bg-surface-container/60 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="flex justify-between items-start mb-4 relative z-10">
            <span className="font-label-caps text-label-caps text-on-surface-variant">Investor Conversion</span>
            <span className="material-symbols-outlined text-primary/80">filter_alt</span>
          </div>
          <div className="relative z-10 flex items-baseline gap-3">
            <span className="font-headline-md text-headline-md text-on-surface">0%</span>
            <span className="font-label-caps text-label-caps text-[#8ab4f8] flex items-center">
              <span className="material-symbols-outlined text-[14px]">trending_up</span>
              0%
            </span>
          </div>
        </div>

        {/* Volume Card */}
        <div className="bg-surface-container/60 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="flex justify-between items-start mb-4 relative z-10">
            <span className="font-label-caps text-label-caps text-on-surface-variant">30D Transaction Vol.</span>
            <span className="material-symbols-outlined text-primary/80">account_balance</span>
          </div>
          <div className="relative z-10 flex items-baseline gap-3">
            <span className="font-headline-md text-headline-md text-on-surface">$0</span>
            <span className="font-label-caps text-label-caps text-on-surface-variant flex items-center">Flat</span>
          </div>
        </div>
      </section>

      {/* Middle Row: Charts & Queues */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Transaction Monitoring */}
        <div className="xl:col-span-2 bg-surface-container/40 backdrop-blur-xl border border-white/10 rounded-xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Global Deal Flow</h2>
            <div className="flex gap-2">
              <button className="px-3 py-1 bg-surface border border-white/10 rounded font-label-caps text-label-caps text-on-surface hover:text-primary transition-colors">
                1W
              </button>
              <button className="px-3 py-1 bg-primary/20 border border-primary/50 rounded font-label-caps text-label-caps text-primary transition-colors">
                1M
              </button>
              <button className="px-3 py-1 bg-surface border border-white/10 rounded font-label-caps text-label-caps text-on-surface hover:text-primary transition-colors">
                1Y
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-[300px] relative border-b border-l border-white/10 flex items-end pt-4 pb-1 pl-1">
            {/* Y Axis Labels */}
            <div className="absolute -left-10 top-0 bottom-0 flex flex-col justify-between text-on-surface-variant font-label-caps text-label-caps py-2 text-right w-8">
              <span>$0</span>
              <span>$0</span>
              <span>$0</span>
              <span>$0</span>
              <span>$0</span>
              <span>0</span>
            </div>
            {/* Background Grid */}
            <div className="absolute inset-0 border-t border-white/5 top-[20%]"></div>
            <div className="absolute inset-0 border-t border-white/5 top-[40%]"></div>
            <div className="absolute inset-0 border-t border-white/5 top-[60%]"></div>
            <div className="absolute inset-0 border-t border-white/5 top-[80%]"></div>
            {/* Bars */}
            <div className="w-full flex justify-between items-end h-full px-4 gap-2 relative z-10">
              <div className="w-full bg-primary/20 hover:bg-primary/40 transition-colors rounded-t-sm h-[0%] relative group">
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-surface p-1 rounded border border-white/10 font-label-caps text-label-caps opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  $0
                </div>
              </div>
              <div className="w-full bg-primary/20 hover:bg-primary/40 transition-colors rounded-t-sm h-[0%]"></div>
              <div className="w-full bg-primary/40 hover:bg-primary/60 transition-colors rounded-t-sm h-[0%] border-t border-primary"></div>
              <div className="w-full bg-primary/20 hover:bg-primary/40 transition-colors rounded-t-sm h-[0%]"></div>
              <div className="w-full bg-primary/20 hover:bg-primary/40 transition-colors rounded-t-sm h-[0%]"></div>
              <div className="w-full bg-primary/60 hover:bg-primary/80 transition-colors rounded-t-sm h-[0%] border-t border-primary relative group">
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-surface p-1 rounded border border-white/10 font-label-caps text-label-caps opacity-0 group-hover:opacity-100 transition-opacity text-primary whitespace-nowrap">
                  $0
                </div>
              </div>
              <div className="w-full bg-primary/20 hover:bg-primary/40 transition-colors rounded-t-sm h-[70%]"></div>
              <div className="w-full bg-primary/20 hover:bg-primary/40 transition-colors rounded-t-sm h-[40%]"></div>
            </div>
          </div>
          <div className="flex justify-between text-on-surface-variant font-label-caps text-label-caps mt-3 pl-2">
            <span>W1</span>
            <span>W2</span>
            <span>W3</span>
            <span>W4</span>
          </div>
        </div>

        {/* Moderation Queue */}
        <div className="bg-surface-container/40 backdrop-blur-xl border border-white/10 rounded-xl p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Moderation Queue</h2>
            <span className="font-label-caps text-label-caps text-on-surface-variant bg-surface px-2 py-1 rounded border border-white/10">
              0 Pending
            </span>
          </div>
          <div className="flex flex-col gap-4 flex-1 overflow-y-auto pr-2">
            {queueItems.map((item, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-lg bg-surface border border-white/5 hover:border-white/20 transition-colors group cursor-pointer ${
                  item.type === "Draft" ? "opacity-70" : ""
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="font-button-text text-button-text text-on-surface group-hover:text-primary transition-colors">
                    {item.title}
                  </span>
                  <span
                    className={`font-label-caps text-label-caps px-2 py-0.5 rounded border ${
                      item.type === "Review"
                        ? "text-primary bg-primary/10 border-primary/20"
                        : item.type === "KYC Verify"
                        ? "text-[#8ab4f8] bg-[#8ab4f8]/10 border-[#8ab4f8]/20"
                        : "text-on-surface-variant bg-white/5 border-white/10"
                    }`}
                  >
                    {item.type}
                  </span>
                </div>
                <p className="font-body-md text-body-md text-on-surface-variant text-sm line-clamp-2 mb-3">
                  {item.desc}
                </p>
                <div className="flex justify-between items-center text-xs text-on-surface-variant">
                  <span className="font-label-caps">By: {item.by}</span>
                  <span className="font-label-caps">{item.time}</span>
                </div>
              </div>
            ))}
          </div>
          <button className="mt-4 w-full py-2 bg-transparent border border-white/10 text-on-surface font-button-text text-button-text rounded hover:bg-white/5 transition-colors">
            View All Queue
          </button>
        </div>
      </section>

      {/* User Management Table */}
      <section className="bg-surface-container/40 backdrop-blur-xl border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center bg-surface-container/20 gap-4">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Institutional Access Registry</h2>
          <div className="relative w-full sm:w-auto">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
              search
            </span>
            <input
              className="bg-surface border border-white/10 rounded pl-10 pr-4 py-2 text-sm font-body-md text-on-surface focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 w-full sm:w-64 transition-all animate-none"
              placeholder="Search entity or hash..."
              type="text"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface/50 border-b border-white/10">
                <th className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">
                  Entity Name
                </th>
                <th className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">
                  Clearance Level
                </th>
                <th className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap">
                  Total Deployed
                </th>
                <th className="p-4 font-label-caps text-label-caps text-on-surface-variant whitespace-nowrap text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-body-md text-body-md text-on-surface">
              {entities.map((ent, idx) => (
                <tr key={idx} className="hover:bg-white/[0.02] transition-colors group">
                  <td className="p-4 flex items-center gap-3">
                    {ent.avatar === "warning" ? (
                      <div className="w-8 h-8 rounded-full overflow-hidden border border-error/20 bg-error/5 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-error text-[16px]">warning</span>
                      </div>
                    ) : ent.avatar ? (
                      <div className="w-8 h-8 rounded-full overflow-hidden border border-white/10 shrink-0">
                        <img className="w-full h-full object-cover" alt={ent.name} src={ent.avatar} />
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full overflow-hidden border border-white/10 bg-surface flex items-center justify-center font-label-caps text-label-caps text-on-surface-variant shrink-0">
                        AS
                      </div>
                    )}
                    <span className={`font-semibold group-hover:text-primary transition-colors ${ent.status === "Suspended" ? "text-error" : ""}`}>
                      {ent.name}
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`font-label-caps text-label-caps border px-2 py-1 rounded bg-opacity-5 ${
                        ent.clearance.includes("Tier 1")
                          ? "text-[#8ab4f8] border-[#8ab4f8]/20 bg-[#8ab4f8]"
                          : ent.clearance.includes("Tier 2")
                          ? "text-on-surface-variant border-white/10 bg-white"
                          : ent.clearance.includes("Creator")
                          ? "text-primary border-primary/20 bg-primary"
                          : "text-error border-error/20 bg-error"
                      }`}
                    >
                      {ent.clearance}
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`flex items-center gap-1.5 text-sm ${
                        ent.status.includes("Active")
                          ? "text-on-surface"
                          : ent.status.includes("Suspended")
                          ? "text-error font-semibold"
                          : "text-on-surface-variant"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          ent.status.includes("Active")
                            ? "bg-primary"
                            : ent.status.includes("Suspended")
                            ? "bg-error animate-pulse"
                            : "bg-on-surface-variant"
                        }`}
                      ></span>
                      {ent.status}
                    </span>
                  </td>
                  <td className="p-4 font-label-caps text-label-caps">{ent.deployed}</td>
                  <td className="p-4 text-right">
                    <button className="text-on-surface-variant hover:text-primary transition-colors">
                      <span className="material-symbols-outlined text-[20px]">
                        {ent.status === "Suspended" ? "policy" : "more_vert"}
                      </span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-white/10 flex justify-center bg-surface-container/20">
          <button className="font-button-text text-button-text text-on-surface-variant hover:text-primary transition-colors flex items-center gap-2">
            Load More Records
            <span className="material-symbols-outlined text-[16px]">expand_more</span>
          </button>
        </div>
      </section>
    </>
  );
}
