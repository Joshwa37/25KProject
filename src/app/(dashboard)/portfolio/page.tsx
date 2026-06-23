import Link from "next/link";

export default function PortfolioPage() {
  const galleryItems = [
    {
      title: "Neon Reverie - Ext. Night",
      role: "Color Grade / DP",
      status: "Public",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCjKL5qttj9TzbjO37PUYp75kC4XoUleZguzlmGqNVOP8x9Ela9oeXgdbZrqmB8Rec9fiw4Qwpl5Q1XZsvcDLMWUFjfGcPNzd1FnZrVi2vEieIHkFdLboVovdYwLSzjIOmhoVFkH064YUYJjfm3lDCKgGxBJ-AAIZFgetfKJ53nyWlNSfdDfg_EjDT-CVPhQJ_77JJ2qGpo2mUCyyo6zyMhlcjgB_YM7k8XA0AVxvIikyVm2OIfv3jdR7B066oy9gZDNz4pYSqxM2sp",
    },
    {
      title: "The Concrete Echo",
      role: "Director",
      status: "Public",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDo6DvHQIuE7l0YM9c0-mlyiM-hueWLOYzRpTzoiVYpdtT0GQ1JoJ6VcrvWm5zLKSO7F6wJa8RbbmExkd3J5jsQJVxAsidObq3VnbhZelGWrAGEaApFi07r223_pAyLWswKca2rXY7ukJZ0l6k0-cWqu6g5vsisIqOPAMCAyU-iMKf-lWQxgNQ-Lbrah39mumthH5jJi4IW8EGcww-h62UKhjhCn7frlGWEno5EWey9dr-yOdeWTR5NXMFvDsvdadZKy47WgvU29OpV",
    },
    {
      title: "2024 Showreel",
      role: "Compilation",
      status: "Draft",
      isReel: true,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBT36c9tJ2cOGsy801b3hOcU2hkq18DWN-zbBdG1_kvdCDtc3kwSUfbxgVWnj562swr46g8MGX1pqoJ_6eRM4JteZaKyzXz1y9xWBz-JhAtr322PVZe5GJdGgSGXVuPLpI_Pz5VshLki--NZUb5GjdSyrH0cjGU3LbVixG72SpUW0h88xxVi1ji1PoQBtpRzrovs5j3ZZPocOLY8h3xKNjQ8piCG_3-y7lXmmUQXHGbyce807htVKD0DzlN4BF_TaF8f9zoR6M-PkQL",
    },
  ];

  return (
    <>
      {/* Page Header */}
      <header className="flex justify-between items-end border-b border-white/10 pb-6">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2 tracking-widest">Talent Identity</p>
          <h2 className="font-headline-md text-headline-md text-on-surface">Portfolio Workspace</h2>
        </div>
        <div className="flex gap-4">
          <Link
            href="/talentprofile"
            className="bg-transparent border border-outline-variant text-on-surface font-button-text text-button-text py-2 px-6 rounded hover:bg-white/5 transition-all duration-200 flex items-center justify-center"
          >
            Preview Profile
          </Link>
          <button className="bg-primary text-on-primary font-button-text text-button-text py-2 px-6 rounded hover:bg-primary-fixed transition-all duration-200 shadow-[0_0_10px_rgba(242,202,80,0.15)] animate-none">
            Save Changes
          </button>
        </div>
      </header>

      {/* Top Section Grid: Upload & Settings Overview */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* 1. Media Upload Zone */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-headline-sm text-headline-sm text-on-surface text-[20px]">Asset Ingestion</h3>
            <span className="font-label-caps text-label-caps text-on-surface-variant bg-surface-container py-1 px-3 rounded-full border border-white/5">
              Max 50MB / File
            </span>
          </div>
          <div className="relative group bg-[#1C1F26]/60 backdrop-blur-md border border-dashed border-outline-variant hover:border-primary/50 rounded-xl p-16 flex flex-col items-center justify-center transition-all duration-300 cursor-pointer overflow-hidden min-h-[320px]">
            <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
            <div className="w-16 h-16 rounded-full bg-surface-container-high border border-white/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg">
              <span className="material-symbols-outlined text-[32px] text-on-surface-variant group-hover:text-primary transition-colors">
                cloud_upload
              </span>
            </div>
            <p className="font-body-lg text-body-lg text-on-surface text-center mb-2">
              Drag &amp; drop high-res stills, reels, or documents
            </p>
            <p className="font-body-md text-body-md text-on-surface-variant text-center mb-8 max-w-md">
              Supported formats: .mp4, .mov, .jpg, .png, .pdf. Assets are processed securely for industry distribution.
            </p>
            <button className="bg-surface-container-highest border border-outline-variant text-on-surface font-button-text text-button-text py-2 px-6 rounded hover:bg-white/10 transition-colors z-10">
              Browse Local Files
            </button>
          </div>
        </section>

        {/* 4. Profile Settings Overview */}
        <section className="col-span-12 lg:col-span-4 flex flex-col gap-4">
          <h3 className="font-headline-sm text-headline-sm text-on-surface text-[20px]">Identity Overview</h3>
          <div className="bg-[#1C1F26]/80 backdrop-blur-xl border border-white/5 rounded-xl p-6 flex flex-col h-full gap-6">
            <div className="flex items-center gap-4 border-b border-white/5 pb-6">
              <div className="relative">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-primary/30 p-0.5">
                  <div className="w-full h-full rounded-full overflow-hidden bg-surface-container">
                    <img
                      alt="User Profile"
                      className="w-full h-full object-cover"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuC__USS7pvnfb2_vLIO0CPypsJ7KCz3wMpz3X15OLVdU-nQDA6BBV_Dm3Qru_ts_9MIM9BWvjCGqvyIoVdOBHsNwujyyQmGUlxgiVq5H3Xof0osWatpkzOZ4XfCGxmiplIgOkghHJdyaEpw9MzMIXMHrwzDX4tGxKsPGwud76EUBZah8ULdciyMoTG_gtPxvURiI2YSm3Wtv5Ft1gZczNFQlFg_vHofi6Sqs4QemF3euEB-LlthSUG6ql9twpEmmVsPPY6CqRWa47rr"
                    />
                  </div>
                </div>
                <button className="absolute bottom-0 right-0 w-6 h-6 bg-surface-container-high rounded-full border border-white/10 flex items-center justify-center hover:bg-surface-bright transition-colors cursor-pointer">
                  <span className="material-symbols-outlined text-[14px] text-on-surface">edit</span>
                </button>
              </div>
              <div>
                <h4 className="font-headline-md text-headline-md text-[18px] leading-tight text-on-surface">Elias Thorne</h4>
                <p className="font-body-md text-body-md text-on-surface-variant text-[14px]">Cinematographer / Director</p>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <p className="font-label-caps text-label-caps text-on-surface-variant">Primary Disciplines</p>
              <div className="flex flex-wrap gap-2">
                <span className="bg-primary/10 text-primary border border-primary/20 px-3 py-1 rounded font-label-caps text-[10px] uppercase">
                  Cinematography
                </span>
                <span className="bg-surface-container text-on-surface border border-white/10 px-3 py-1 rounded font-label-caps text-[10px] uppercase">
                  Color Grading
                </span>
                <span className="bg-surface-container text-on-surface border border-white/10 px-3 py-1 rounded font-label-caps text-[10px] uppercase">
                  VFX Supervision
                </span>
              </div>
            </div>
            <div className="mt-auto bg-surface-container-low rounded-lg p-4 border border-white/5">
              <div className="flex justify-between items-center mb-2">
                <p className="font-label-caps text-label-caps text-on-surface-variant">Representation</p>
                <Link href="#" className="text-primary hover:underline font-label-caps text-[10px]">
                  Edit
                </Link>
              </div>
              <p className="font-body-md text-body-md text-on-surface text-[14px]">Creative Artists Agency (CAA)</p>
              <p className="font-body-md text-body-md text-on-surface-variant text-[12px]">Los Angeles, CA</p>
            </div>
          </div>
        </section>
      </div>

      {/* Middle Section: Curated Gallery Manager */}
      <section className="flex flex-col gap-6">
        <div className="flex justify-between items-center border-b border-white/5 pb-4">
          <div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface">Curated Gallery</h3>
            <p className="font-body-md text-body-md text-on-surface-variant text-[14px]">
              Manage visibility and ordering of public portfolio assets.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button className="w-10 h-10 rounded border border-white/10 bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:border-white/20 transition-all">
              <span className="material-symbols-outlined text-[20px]">grid_view</span>
            </button>
            <button className="w-10 h-10 rounded border border-white/10 bg-transparent flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:border-white/20 transition-all">
              <span className="material-symbols-outlined text-[20px]">view_list</span>
            </button>
          </div>
        </div>

        {/* Grid Layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {galleryItems.map((item, idx) => (
            <div
              key={idx}
              className="group relative rounded-xl overflow-hidden aspect-[4/5] bg-surface-container border border-white/5"
            >
              <img
                alt={item.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                src={item.image}
              />
              {item.isReel && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <div className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined text-white text-[24px] ml-1">play_arrow</span>
                  </div>
                </div>
              )}
              <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm border border-white/10 px-2 py-1 rounded font-label-caps text-[10px] text-white flex items-center gap-1 z-20">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${item.status === "Public" ? "bg-secondary-container" : "bg-outline"}`}
                ></span>{" "}
                {item.status}
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1115]/90 via-[#0F1115]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 z-20">
                <p className="font-button-text text-button-text text-white mb-1 truncate">{item.title}</p>
                <p className="font-body-md text-[12px] text-on-surface-variant mb-4">{item.role}</p>
                <div className="flex gap-2">
                  <button className="flex-1 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-white font-button-text text-[12px] py-1.5 rounded transition-colors flex items-center justify-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">edit</span> Edit
                  </button>
                  <button className="w-8 h-8 flex items-center justify-center bg-error-container/20 hover:bg-error-container/50 border border-error/20 text-error rounded transition-colors">
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Add New Placeholder */}
          <div className="rounded-xl border-2 border-dashed border-white/10 hover:border-primary/50 bg-surface-container/20 flex flex-col items-center justify-center aspect-[4/5] cursor-pointer transition-colors group">
            <div className="w-12 h-12 rounded-full bg-surface-container border border-white/5 flex items-center justify-center mb-3 group-hover:bg-primary/10 transition-colors">
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors text-[24px]">
                add
              </span>
            </div>
            <p className="font-button-text text-button-text text-on-surface-variant group-hover:text-on-surface transition-colors">
              Add to Gallery
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Section: External Links */}
      <section className="bg-[#1C1F26]/60 backdrop-blur-lg border border-white/5 p-8 rounded-xl flex flex-col gap-6">
        <div>
          <h3 className="font-headline-sm text-headline-sm text-on-surface">External Presence</h3>
          <p className="font-body-md text-body-md text-on-surface-variant text-[14px] mt-1">
            Connect industry profiles to authenticate your portfolio.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          <div className="flex flex-col gap-2">
            <label className="font-label-caps text-label-caps text-on-surface-variant">IMDb Pro URL</label>
            <div className="relative flex items-center">
              <div className="absolute left-4 text-on-surface-variant flex items-center">
                <span className="material-symbols-outlined text-[18px]">movie</span>
              </div>
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg py-3 pl-12 pr-4 text-on-surface font-body-md text-[14px] focus:outline-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container transition-all"
                placeholder="https://pro.imdb.com/name/..."
                type="text"
                defaultValue="https://pro.imdb.com/name/nm1234567/"
              />
              <div className="absolute right-4 text-primary flex items-center">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="font-label-caps text-label-caps text-on-surface-variant">LinkedIn Profile</label>
            <div className="relative flex items-center">
              <div className="absolute left-4 text-on-surface-variant flex items-center">
                <span className="material-symbols-outlined text-[18px]">work</span>
              </div>
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg py-3 pl-12 pr-4 text-on-surface font-body-md text-[14px] focus:outline-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container transition-all"
                placeholder="https://linkedin.com/in/..."
                type="text"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2 md:col-span-2">
            <label className="font-label-caps text-label-caps text-on-surface-variant">Personal Reel / Website</label>
            <div className="relative flex items-center w-full lg:w-1/2">
              <div className="absolute left-4 text-on-surface-variant flex items-center">
                <span className="material-symbols-outlined text-[18px]">language</span>
              </div>
              <input
                className="w-full bg-[#0F1115] border border-white/10 rounded-lg py-3 pl-12 pr-4 text-on-surface font-body-md text-[14px] focus:outline-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container transition-all"
                placeholder="https://www.yourdomain.com"
                type="text"
                defaultValue="https://www.eliasthorne.film"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
