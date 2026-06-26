import Link from "next/link";

export default function TalentDiscoveryPage() {
  const talents = [
    {
      name: "Julian Vance",
      role: "Lead Actor",
      rating: "4.9",
      location: "London, UK",
      experience: "12 yrs",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAzrUYsokYfgr1Xe1nknfDm4z-Os1XynoOd2yEzSvy-wBpvv95kzUvRfvG2200bfzGzXXViELG17xhRv_9v3ynoVBaVTnQ9Clj10qj2qj8A0l-agp0VIdjUAOhL0LQImlP5CmPcEQycpFxhPCvpUR30wlhC7Ps_8nCtBCgOespGRRe147cH2XUqG6ng0uiPixQqUCY-yZcwVGKewJRN1ex7xghnoV24FD6epBuf62znXhCr6OoMAOZMYAVFpgU9RGc68Fy21kcIzCiP",
    },
    {
      name: "Elena Rostova",
      role: "Cinematographer",
      rating: "5.0",
      location: "Prague, CZ",
      experience: "8 yrs",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBq090AYl5xPZRDMdtBL0wR5pl6FZzS7RKVcWwB-2c87adARa0s8S-VBB1mzRoZM9MVejWJgpD2jj60M3O4MOR4GJJLIdbF6njEosY2GIH3cOxQIKnEA-UqVbpwJcXCtgRmIok36eHknhkyPYl7ahJurdvcEhBlfMsRoJytfA12Q1-7sIVemxHP2j-jzsbGrCfrsVOdYBymYT4ycj50Em9FEPUVOJgwY6lI7-F6eF6ib0xJ_kjvrG5B4Ae9L0dzHWPeTqk0zV-HR2mj",
    },
    {
      name: "Marcus Thorne",
      role: "Director",
      rating: "4.8",
      location: "Los Angeles, CA",
      experience: "15 yrs",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDmH0MA8hVAuLl3VHyQ5XHoGul2OLj0kJi9_fO0oXk5stM5gpaP_5pc9phECvW_9WYiQ3mawotLFVhY1iIzCHQsLQtcovNTYzBGKq5ADOsOEILK2CFkLj6_T-iUF0ptpjkf8R2gG0B57r3ZcJoUfwnDZzmpVFGu0djz8a4ozz2DyjidNAkJyXayWgfT4wn-_6idlXeoa5-ITQmtCBE3W_37sVXrXynxd1P6i0BDAAWMpW-LZ83_uFATOYGJg-yko-dLbfu96sUyH7H9",
    },
    {
      name: "Sarah Jenkins",
      role: "Character Actor",
      rating: "4.7",
      location: "New York, NY",
      experience: "20 yrs",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCEvsLZ7l4uI7O92zQ39JynFA7rpDCfGtXKttrybRnN4CJ3wghO1cyN93spDL8sTLCWBr4ys1zJAjKj0Jxs4BH6DHaqVEpVkTVkm7gfykgCUo227nXwNVJiz5K7VXkAoHWBy8ZJhUDaMpGOJy1XQq4Xgc-SCVN8VSB1dPebLe5ZvUmfuy9jQE-0Cw3dFYnfpp0Pa8m9TtIuA4tHGQyWHKwz1rG5N9McymvHzr9uYrO4M6tdx2222-hG60EzeqM3Xx0IHYpjDU-2o8Vu",
    },
    {
      name: "David Chen",
      role: "Sound Designer",
      rating: "4.9",
      location: "Vancouver, BC",
      experience: "10 yrs",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCkT7g0pBDQrBRgQBqWxNIsWhuYkmDxTx8PF8Swc2KmFwnaorrxGnvpejn0Da1ZB9ndy1tWgyDQNj_l5c3ozJmzf9hIiuX3vIDx8ZzUSgVb7mi-8SVDZoI9WgscZSsN2rnZngYRnawqrj4TFA2oOVq76gA814ej-sFnZxFAEVmtyMZmMOK-WQEwrsBaJ0PRgz-9HbtxDSZB44ce03lFZTxfBy3yVHNk1ueAbNclT-URwemIW7kZmwPf6fxKCAUZBisDELBWA9pW1r5B",
    },
    {
      name: "Amara Singh",
      role: "Stunt Coordinator",
      rating: "5.0",
      location: "Atlanta, GA",
      experience: "14 yrs",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCmCXGE1rl-C5V3jcnLoLPLePE7U4O8R7rkNoRcS6pDyLroCysWCcvJboQo5TXOdjCTxpAs5BMmQOVbLZAURZPHo7azf2vEp4RB5zm_GEqGAMd-Dq1zser9tW09Wz19WW5d5Lf_b_5SUg2KrtSzqxuH9Ll7Cpmx71wEc-KvVje9ovF0fppN1zs8kg9Z7YU30ctSbHMZMj-SPOBYyt1zT73GopUt1akqkOglT4VxPfiLf-OXayaqjR8rL0gdXXZ0oBFBNWWm20SzUifo",
    },
  ];

  return (
    <div className="flex-grow pt-28 pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full">
      {/* Search & Hero Section */}
      <section className="mb-12 flex flex-col items-center text-center">
        <h1 className="font-headline-md text-headline-md text-on-background mb-6">
          Discover Extraordinary Talent
        </h1>
        <div className="w-full max-w-3xl relative">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant">
            search
          </span>
          <input
            className="w-full bg-surface-container border border-white/10 rounded-full py-4 pl-12 pr-6 text-on-surface focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 focus:outline-none transition-all placeholder:text-on-surface-variant font-body-lg text-body-lg"
            placeholder="Search by name, role, or cinematic style..."
            type="text"
          />
          <button className="absolute right-2 top-1/2 -translate-y-1/2 bg-primary text-on-primary rounded-full w-10 h-10 flex items-center justify-center hover:bg-surface-tint transition-colors">
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
        </div>
        {/* Trending Tags */}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <span className="font-label-caps text-label-caps text-on-surface-variant opacity-70 flex items-center">
            TRENDING:
          </span>
          <button className="px-3 py-1 rounded-full border border-white/10 text-on-surface-variant font-label-caps text-label-caps hover:bg-white/5 hover:text-primary transition-colors">
            Method Actors
          </button>
          <button className="px-3 py-1 rounded-full border border-white/10 text-on-surface-variant font-label-caps text-label-caps hover:bg-white/5 hover:text-primary transition-colors">
            Cinematographers
          </button>
          <button className="px-3 py-1 rounded-full border border-white/10 text-on-surface-variant font-label-caps text-label-caps hover:bg-white/5 hover:text-primary transition-colors">
            VFX Supervisors
          </button>
          <button className="px-3 py-1 rounded-full border border-white/10 text-on-surface-variant font-label-caps text-label-caps hover:bg-white/5 hover:text-primary transition-colors">
            Foley Artists
          </button>
        </div>
      </section>

      {/* Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 glass-panel rounded-xl p-6 lg:sticky lg:top-32">
          <div className="flex items-center justify-between mb-6 border-b border-white/10 pb-4">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Filters</h2>
            <button className="font-button-text text-button-text text-primary/70 hover:text-primary transition-colors">
              Reset
            </button>
          </div>
          <div className="space-y-6">
            {/* Role Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Primary Role
              </label>
              <div className="relative">
                <select className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md">
                  <option>All Roles</option>
                  <option>Actor / Actress</option>
                  <option>Director</option>
                  <option>Cinematographer</option>
                  <option>Screenwriter</option>
                  <option>Editor</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Age Range Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Age Range
              </label>
              <div className="relative">
                <select className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md">
                  <option>All Ages</option>
                  <option>Under 18</option>
                  <option>18-25</option>
                  <option>26-35</option>
                  <option>36-50</option>
                  <option>50+</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Height Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Height
              </label>
              <div className="relative">
                <select className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md">
                  <option>Any Height</option>
                  <option>Under 5'0"</option>
                  <option>5'0" - 5'5"</option>
                  <option>5'6" - 5'11"</option>
                  <option>6'0" +</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Color Tone Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Color Tone
              </label>
              <div className="relative">
                <select className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md">
                  <option>All Color Tones</option>
                  <option>Fair</option>
                  <option>Medium</option>
                  <option>Olive</option>
                  <option>Brown</option>
                  <option>Dark</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Skills Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Specialized Skills
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    className="form-checkbox rounded bg-surface border-white/10 text-primary focus:ring-primary focus:ring-offset-background"
                    type="checkbox"
                  />
                  <span className="text-on-surface group-hover:text-primary transition-colors">
                    Method Acting
                  </span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    className="form-checkbox rounded bg-surface border-white/10 text-primary focus:ring-primary focus:ring-offset-background"
                    type="checkbox"
                  />
                  <span className="text-on-surface group-hover:text-primary transition-colors">
                    Stunt Driving
                  </span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    className="form-checkbox rounded bg-surface border-white/10 text-primary focus:ring-primary focus:ring-offset-background"
                    type="checkbox"
                  />
                  <span className="text-on-surface group-hover:text-primary transition-colors">
                    Dialect Mastery
                  </span>
                </label>
              </div>
            </div>

            {/* Experience Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Experience (Years)
              </label>
              <div className="flex gap-2">
                <input
                  className="w-1/2 bg-surface border border-white/10 rounded py-2 px-3 text-on-surface focus:border-secondary-container outline-none font-body-md placeholder:text-on-surface-variant/50"
                  placeholder="Min"
                  type="number"
                />
                <span className="text-on-surface-variant self-center">-</span>
                <input
                  className="w-1/2 bg-surface border border-white/10 rounded py-2 px-3 text-on-surface focus:border-secondary-container outline-none font-body-md placeholder:text-on-surface-variant/50"
                  placeholder="Max"
                  type="number"
                />
              </div>
            </div>

            {/* Location Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Location base
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                  location_on
                </span>
                <input
                  className="w-full bg-surface border border-white/10 rounded py-2 pl-9 pr-3 text-on-surface focus:border-secondary-container outline-none font-body-md"
                  placeholder="City or Region"
                  type="text"
                />
              </div>
            </div>

            <button className="w-full bg-surface-container-high border border-white/10 text-on-surface font-button-text py-2 rounded hover:border-primary/50 hover:text-primary transition-all mt-4">
              Apply Filters
            </button>
          </div>
        </aside>

        {/* Main Content Area: Talent Grid */}
        <div className="lg:col-span-9">
          <div className="flex justify-between items-end mb-6">
            <p className="text-on-surface-variant font-body-md">
              Showing <span className="text-on-surface font-semibold">24</span> elite professionals
            </p>
            <div className="flex items-center gap-2">
              <span className="font-label-caps text-label-caps text-on-surface-variant">
                Sort by:
              </span>
              <select className="bg-transparent text-primary font-button-text border-none focus:ring-0 cursor-pointer text-sm">
                <option className="bg-surface text-on-surface">Relevance</option>
                <option className="bg-surface text-on-surface">Top Rated</option>
                <option className="bg-surface text-on-surface">Newest Additions</option>
              </select>
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {talents.map((talent) => (
              <Link
                key={talent.name}
                href={talent.name === "Elena Rostova" ? "/talent/1" : talent.name === "Julian Vance" ? "/talent/2" : "/talent/3"}
                className="group relative h-96 rounded-xl overflow-hidden cursor-pointer border border-white/5 hover:border-primary/30 transition-colors duration-300"
              >
                <div
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                  style={{ backgroundImage: `url('${talent.image}')` }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e12] via-[#0c0e12]/60 to-transparent opacity-90"></div>
                <div className="absolute bottom-0 w-full p-5 flex flex-col gap-1">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">
                        {talent.name}
                      </h3>
                      <p className="font-label-caps text-label-caps text-primary tracking-widest mt-1">
                        {talent.role}
                      </p>
                    </div>
                    <div className="bg-surface/50 backdrop-blur-md px-2 py-1 rounded flex items-center gap-1 border border-white/10">
                      <span className="material-symbols-outlined text-primary text-sm">
                        star
                      </span>
                      <span className="font-button-text text-sm font-bold text-on-surface">
                        {talent.rating}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-3 text-on-surface-variant text-sm">
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">location_on</span>{" "}
                      {talent.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">work_history</span>{" "}
                      {talent.experience}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          <div className="mt-12 flex justify-center gap-2">
            <button className="w-10 h-10 rounded border border-white/10 flex items-center justify-center text-on-surface-variant hover:border-primary/50 hover:text-primary transition-colors">
              <span className="material-symbols-outlined text-sm">chevron_left</span>
            </button>
            <button className="w-10 h-10 rounded bg-primary/10 border border-primary text-primary font-button-text flex items-center justify-center">
              1
            </button>
            <button className="w-10 h-10 rounded border border-white/10 flex items-center justify-center text-on-surface hover:border-primary/50 hover:text-primary transition-colors font-button-text">
              2
            </button>
            <button className="w-10 h-10 rounded border border-white/10 flex items-center justify-center text-on-surface hover:border-primary/50 hover:text-primary transition-colors font-button-text">
              3
            </button>
            <span className="w-10 h-10 flex items-center justify-center text-on-surface-variant">
              ...
            </span>
            <button className="w-10 h-10 rounded border border-white/10 flex items-center justify-center text-on-surface-variant hover:border-primary/50 hover:text-primary transition-colors">
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
