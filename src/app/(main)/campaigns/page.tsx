import Link from "next/link";

export default function CampaignsPage() {
  const campaigns = [
    {
      title: "Echoes in the Dust",
      creator: "Julian Vance",
      category1: "Indie",
      category2: "Thriller",
      timeLeft: "14 Days Left",
      raised: "$0",
      goal: "$100k",
      progress: 0,
      funded: false,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCn1TTGCTxv-xapEI1HJlUtZKlGpeJKsRXvFSNJsOIuq8uLw5kC0ufaW7kgIYUt70LrczrIKl-gT_pbgJHZ9qmanoZNtWGf1gYYijv51cIEP1BawV3yXbo7pR-qDgH0MTQ5dxVtrjXYRQz-lrglumzGBPoh3wurbSNStIXCD6DVthaYY8iPPMvPNmCdMWbgg3myTP5mEVeTpqB9YcUzAPakHw6U_UIicWZPVUFwJ9RmQGz5RxTcGeL0E7cgvX6RdwbWq0H9PFwLIxAj",
      creatorAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuCGMv9aUolapVLj0V-jvut-osffbqTwKvwmaQ-g5uhLcrPgUwcdSCqvLk-yMG9GM3V4mSNxaKWzyWuvXBk7uMlQCha8jbHUIaK_iEzWi4e-UkoNwyXOu-zt9o1FCqPDcn7na4_GwidC4QCxgqLzBTI5le_e4qpc2dqpCokUa8JSRX3Hdy94UDZk-5qZ8EnFJgDUCEzjMgpn_ncF1qKSQL5WD-UWMse8VEfT1rP5AKeLEhLSlExQZhVuZSly2zI1iHVxpb0ttdXPkLhv",
    },
    {
      title: "The Monolith",
      creator: "Render Studio Inc.",
      category1: "VFX",
      category2: "Sci-Fi",
      timeLeft: "12 Days Left",
      raised: "$0",
      goal: "$1M",
      progress: 0,
      funded: false,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAUAbLewdFDEGmlrMGTA2mDrsOWKOE54vvfmAP4NOLAGHhU7b-UBfyttCffLufXd5_9Ap4EtG3bqtLncZ5Sfr3fBZTOLggW5-Q-9e2F5YnZMTSvKvQNW2DCKGMUFAlR5AxG6OjbeyptyRYcH5Bga22Fnh_8UZzXBDNb-GP0EcCaMrsqy0XbvMjUUX1x2z93kPYFURWxu94d6q7M39yEtt9bM2msQ2eW_wMyTY5xCVMGHUxiOKzP_DE33RBV8yrq3qmsbebWskX7Q2BI",
      creatorAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuChPDo0xZMpixQjMZPyvNk3xO8EPmeS5a864rQ24wJTcVV570BOXzCs-h7oNfKYLBg9yJiZmpDZK2ggMw9vVIWPRD3KHQtFcT4m9qUXIcxZXF3EGKTh2rHXfIQK0Z4Jw61rB_guCvj0_P2MCUXaNT4hzSblK5SOJmy1l1K15TTWAOMQkMVE5dqZRAuCPk0ek5ilIn8spdYdy2Q1aJmAhAJBHBAdVGvGEXznzwwOA2YnfH-jVVbNx0EGizOZnGxVIfy2zfybaZlpJlvN",
    },
    {
      title: "Brass & Bone",
      creator: "Elena Rostova",
      category1: "Documentary",
      category2: null,
      timeLeft: "45 Days Left",
      raised: "$0",
      goal: "$80k",
      progress: 0,
      funded: false,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDlBWDhEXp34WkIGhxXwqZvpaL2eDXuEOvWt6sG2i2sSMerd5gA6xcWupFwnEycP-OCokQn7XufI6_3ItFkOWAkwj6bYubm99OLhoGhrntTC6m1Qf5GSAkMSUNEgmGAWZLy1fF_u8AshHntqNfsY4nYupvDseEVo0WDx1937f8KG412IlFdo8oPjIeuPFXGfaBJI7nSSlEaPYkIdniaSfT5qtuKMIGwP30UzTkOjEUVwiJRV58czvOghMz5D0GrlXmtsW6uARDaoH0z",
      creatorAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuDJAlRg-bZibRMJHJIH4AVYAiY_luTAXPsJWUiibwKHhAVwlbGvpXCLoFGjvaNbrOTCpJvZj3ZPP_pjWlgPvX_RJ9yyRXqOa-9-lA0_XFRpK9m87XpuRLayZHwhLrHYcXBBty9C4HE5oCrT53wsy4AwQCLEQyDbt4YtHkal2WDXY025TgdT15umZuHV-MQuL61XORrFhmuRzD8LE2V28qhK2ptiLPV-OWEbTXrELamDHTObdNDirqVhH444Oig6Itv91t2BBS8HvJT9",
    },
    {
      title: "Sundown Run",
      creator: "Apex Productions",
      category1: "Feature",
      category2: "Action",
      timeLeft: "2 Days Left",
      raised: "$0",
      goal: "$500k",
      progress: 0,
      funded: false,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuB6mzG1FRoAN6_pxFkYjbPw7iJuYY0ZLff1UlcgP1QRONkK_l7iOIrzEPJ20bAua9UUg2MUQC4xwslpoIfTaDQaue_ZtVZtzg1_g0pHkzBvklGULlzNHwzEmWnuHMGumP4lW8MtfUxilto2m8pz3J0U5dd12ZYZeZY2S6y_2itf5e6guIO5_C2xM4bSKICGM9GLaGZsIfWBqtteg1KMuH_jAQds0EQg_5GbnebCcfRwvir6wH8z2NpDoxoqfWkCzgzbnlY_ZtrFPAfU",
      creatorAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuALFwaa9Ljnvxp6o0Yi999bPVUowNZqyaBShRp12qqMSjHfWV6YvBXeNjlHv_jDL9ubx9Sm5D5K6ccAS27mbp55ZE78gJ2Pbe3OooWXBalQt-hBIKxP4j0rpSImq8cpCPQCe972LCT-O8KJPKnqKW_8UTRWbLNf2TxKXWcVBxy7oBpjAu89684mmDlcZzZPDV1Np8zdDdC7XF7uoOlpUu3YM7kF0nmAV1CP6a4bi_vPzeHabZP96q0-C2SKfdigx_fhIKp6FKhmyFwB",
    },
  ];

  return (
    <div className="flex-grow pt-32 pb-24 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full">
      {/* Header & Filters */}
      <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface mb-2">Discover Campaigns</h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl">
            Invest in the next generation of cinematic visionaries. Explore active funding rounds across multiple disciplines.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="font-label-caps text-label-caps bg-surface-container border border-outline-variant text-on-surface px-4 py-2 rounded-full hover:border-primary transition-colors bg-primary/10 border-primary text-primary">
            All
          </button>
          <button className="font-label-caps text-label-caps bg-surface-container border border-outline-variant text-on-surface-variant px-4 py-2 rounded-full hover:border-on-surface transition-colors">
            Indie
          </button>
          <button className="font-label-caps text-label-caps bg-surface-container border border-outline-variant text-on-surface-variant px-4 py-2 rounded-full hover:border-on-surface transition-colors">
            Feature
          </button>
          <button className="font-label-caps text-label-caps bg-surface-container border border-outline-variant text-on-surface-variant px-4 py-2 rounded-full hover:border-on-surface transition-colors">
            Documentary
          </button>
          <button className="font-label-caps text-label-caps bg-surface-container border border-outline-variant text-on-surface-variant px-4 py-2 rounded-full hover:border-on-surface transition-colors">
            VFX
          </button>
        </div>
      </header>

      {/* Project Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-gutter">
        {campaigns.map((camp) => (
          <Link
            href={
              camp.title === "Echoes in the Dust" ? "/campaigns/1" :
              camp.title === "The Monolith" ? "/campaigns/2" :
              camp.title === "Brass & Bone" ? "/campaigns/3" :
              "/campaigns/1"
            }
            key={camp.title}
            className={`group bg-surface-container/80 backdrop-blur-[20px] border rounded-xl overflow-hidden flex flex-col hover:border-white/20 transition-all duration-300 relative cursor-pointer ${
              camp.funded ? "border-primary/30 shadow-[0_0_30px_rgba(242,202,80,0.05)]" : "border-white/10"
            }`}
          >
            <div className="relative w-full aspect-[4/5] overflow-hidden">
              <div
                className={`absolute top-3 right-3 z-10 backdrop-blur-md rounded px-2 py-1 flex items-center gap-1 shadow-lg border ${
                  camp.funded
                    ? "bg-primary/10 border-primary/20 text-primary"
                    : "bg-surface-container-high/90 border-white/10 text-on-surface"
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  {camp.funded ? "check_circle" : camp.timeLeft.includes("2 Days") ? "local_fire_department" : "schedule"}
                </span>
                <span className={`font-label-caps text-label-caps ${camp.funded ? "text-primary" : "text-on-surface"}`}>
                  {camp.funded ? "Funded" : camp.timeLeft}
                </span>
              </div>
              <div
                className="w-full h-full bg-cover bg-center group-hover:scale-105 transition-transform duration-700"
                style={{ backgroundImage: `url('${camp.image}')` }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/20 to-transparent"></div>
              <div className="absolute bottom-0 left-0 w-full p-4">
                <div className="flex gap-2 mb-2">
                  <span className="bg-surface/50 backdrop-blur-sm border border-outline-variant rounded px-2 py-0.5 font-label-caps text-label-caps text-on-surface-variant text-[10px]">
                    {camp.category1}
                  </span>
                  {camp.category2 && (
                    <span className="bg-surface/50 backdrop-blur-sm border border-outline-variant rounded px-2 py-0.5 font-label-caps text-label-caps text-on-surface-variant text-[10px]">
                      {camp.category2}
                    </span>
                  )}
                </div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface line-clamp-1 mb-1 group-hover:text-primary transition-colors">
                  {camp.title}
                </h2>
                <div className="flex items-center gap-2">
                  <img
                    alt="Creator Avatar"
                    className="w-5 h-5 rounded-full object-cover grayscale opacity-80"
                    src={camp.creatorAvatar}
                  />
                  <span className="font-body-md text-body-md text-on-surface-variant text-sm">
                    by {camp.creator}
                  </span>
                </div>
              </div>
            </div>
            <div className="p-4 flex flex-col flex-grow justify-between bg-surface-container">
              <div className="mb-4">
                <div className="flex justify-between font-body-md text-body-md text-sm mb-2">
                  <span className="text-on-surface-variant">
                    Raised: <strong className={camp.funded ? "text-primary" : "text-on-surface"}>{camp.raised}</strong>
                  </span>
                  <span className="text-on-surface-variant">Goal: {camp.goal}</span>
                </div>
                <div className="w-full h-[4px] bg-surface-variant rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      camp.funded ? "bg-gradient-to-r from-secondary-container to-primary" : "bg-secondary-container"
                    }`}
                    style={{ width: `${camp.progress}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
