"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function TalentDiscoveryPage() {
  const [dbTalents, setDbTalents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState("All Roles");
  const [selectedAgeRange, setSelectedAgeRange] = useState("All Ages");
  const [selectedHeightRange, setSelectedHeightRange] = useState("Any Height");
  const [selectedColorTone, setSelectedColorTone] = useState("All Color Tones");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [minExp, setMinExp] = useState("");
  const [maxExp, setMaxExp] = useState("");
  const [locationQuery, setLocationQuery] = useState("");

  const commonLanguages = ["English", "Hindi", "Tamil", "Telugu", "Malayalam", "Kannada", "Spanish", "French", "German"];
  const commonSkills = ["Method Acting", "Stunt Driving", "Dialect Mastery", "Classical", "Improvisation"];

  // Default Mock talents to merge with DB
  const mockTalents = [
    {
      id: "mock-1",
      name: "Julian Vance",
      role: "actor",
      rating: "4.9",
      location: "London, UK",
      experience_years: 12,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAzrUYsokYfgr1Xe1nknfDm4z-Os1XynoOd2yEzSvy-wBpvv95kzUvRfvG2200bfzGzXXViELG17xhRv_9v3ynoVBaVTnQ9Clj10qj2qj8A0l-agp0VIdjUAOhL0LQImlP5CmPcEQycpFxhPCvpUR30wlhC7Ps_8nCtBCgOespGRRe147cH2XUqG6ng0uiPixQqUCY-yZcwVGKewJRN1ex7xghnoV24FD6epBuf62znXhCr6OoMAOZMYAVFpgU9RGc68Fy21kcIzCiP",
      height: 182,
      skin_tone: "medium",
      age: 29,
      skills: ["Method Acting", "Dialect Mastery"],
      languages: ["English", "French"],
    },
    {
      id: "mock-2",
      name: "Elena Rostova",
      role: "cinematographer",
      rating: "5.0",
      location: "Prague, CZ",
      experience_years: 8,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBq090AYl5xPZRDMdtBL0wR5pl6FZzS7RKVcWwB-2c87adARa0s8S-VBB1mzRoZM9MVejWJgpD2jj60M3O4MOR4GJJLIdbF6njEosY2GIH3cOxQIKnEA-UqVbpwJcXCtgRmIok36eHknhkyPYl7ahJurdvcEhBlfMsRoJytfA12Q1-7sIVemxHP2j-jzsbGrCfrsVOdYBymYT4ycj50Em9FEPUVOJgwY6lI7-F6eF6ib0xJ_kjvrG5B4Ae9L0dzHWPeTqk0zV-HR2mj",
      height: 168,
      skin_tone: "fair",
      age: 26,
      skills: ["Classical"],
      languages: ["English", "German"],
    },
    {
      id: "mock-3",
      name: "Marcus Thorne",
      role: "director",
      rating: "4.8",
      location: "Los Angeles, CA",
      experience_years: 15,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDmH0MA8hVAuLl3VHyQ5XHoGul2OLj0kJi9_fO0oXk5stM5gpaP_5pc9phECvW_9WYiQ3mawotLFVhY1iIzCHQsLQtcovNTYzBGKq5ADOsOEILK2CFkLj6_T-iUF0ptpjkf8R2gG0B57r3ZcJoUfwnDZzmpVFGu0djz8a4ozz2DyjidNAkJyXayWgfT4wn-_6idlXeoa5-ITQmtCBE3W_37sVXrXynxd1P6i0BDAAWMpW-LZ83_uFATOYGJg-yko-dLbfu96sUyH7H9",
      height: 188,
      skin_tone: "olive",
      age: 38,
      skills: ["Improvisation"],
      languages: ["English", "Spanish"],
    },
    {
      id: "mock-4",
      name: "Sarah Jenkins",
      role: "actor",
      rating: "4.7",
      location: "New York, NY",
      experience_years: 20,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCEvsLZ7l4uI7O92zQ39JynFA7rpDCfGtXKttrybRnN4CJ3wghO1cyN93spDL8sTLCWBr4ys1zJAjKj0Jxs4BH6DHaqVEpVkTVkm7gfykgCUo227nXwNVJiz5K7VXkAoHWBy8ZJhUDaMpGOJy1XQq4Xgc-SCVN8VSB1dPebLe5ZvUmfuy9jQE-0Cw3dFYnfpp0Pa8m9TtIuA4tHGQyWHKwz1rG5N9McymvHzr9uYrO4M6tdx2222-hG60EzeqM3Xx0IHYpjDU-2o8Vu",
      height: 160,
      skin_tone: "brown",
      age: 42,
      skills: ["Method Acting"],
      languages: ["English"],
    },
    {
      id: "mock-5",
      name: "David Chen",
      role: "vfx",
      rating: "4.9",
      location: "Vancouver, BC",
      experience_years: 10,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCkT7g0pBDQrBRgQBqWxNIsWhuYkmDxTx8PF8Swc2KmFwnaorrxGnvpejn0Da1ZB9ndy1tWgyDQNj_l5c3ozJmzf9hIiuX3vIDx8ZzUSgVb7mi-8SVDZoI9WgscZSsN2rnZngYRnawqrj4TFA2oOVq76gA814ej-sFnZxFAEVmtyMZmMOK-WQEwrsBaJ0PRgz-9HbtxDSZB44ce03lFZTxfBy3yVHNk1ueAbNclT-URwemIW7kZmwPf6fxKCAUZBisDELBWA9pW1r5B",
      height: 172,
      skin_tone: "dark",
      age: 33,
      skills: ["Mime"],
      languages: ["Mandarin", "English"],
    },
    {
      id: "mock-6",
      name: "Amara Singh",
      role: "crew",
      rating: "5.0",
      location: "Atlanta, GA",
      experience_years: 14,
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCmCXGE1rl-C5V3jcnLoLPLePE7U4O8R7rkNoRcS6pDyLroCysWCcvJboQo5TXOdjCTxpAs5BMmQOVbLZAURZPHo7azf2vEp4RB5zm_GEqGAMd-Dq1zser9tW09Wz19WW5d5Lf_b_5SUg2KrtSzqxuH9Ll7Cpmx71wEc-KvVje9ovF0fppN1zs8kg9Z7YU30ctSbHMZMj-SPOBYyt1zT73GopUt1akqkOglT4VxPfiLf-OXayaqjR8rL0gdXXZ0oBFBNWWm20SzUifo",
      height: 165,
      skin_tone: "brown",
      age: 31,
      skills: ["Stunt Driving"],
      languages: ["English", "Hindi"],
    },
  ];

  useEffect(() => {
    const fetchActors = async () => {
      try {
        const { data, error } = await supabase
          .from("actor_profiles")
          .select(`
            *,
            profiles:user_id (
              role,
              is_subscribed
            )
          `);

        if (error) throw error;

        if (data) {
          const parsed = data.map((actor: any) => ({
            id: actor.user_id,
            name: actor.name,
            role: actor.profiles?.role || actor.actor_type || "actor",
            rating: "5.0",
            location: actor.location || "Not specified",
            experience_years: actor.experience_years || 0,
            image: actor.photo_url || "https://lh3.googleusercontent.com/aida-public/AB6AXuC__USS7pvnfb2_vLIO0CPypsJ7KCz3wMpz3X15OLVdU-nQDA6BBV_Dm3Qru_ts_9MIM9BWvjCGqvyIoVdOBHsNwujyyQmGUlxgiVq5H3Xof0osWatpkzOZ4XfCGxmiplIgOkghHJdyaEpw9MzMIXMHrwzDX4tGxKsPGwud76EUBZah8ULdciyMoTG_gtPxvURiI2YSm3Wtv5Ft1gZczNFQlFg_vHofi6Sqs4QemF3euEB-LlthSUG6ql9twpEmmVsPPY6CqRWa47rr",
            height: actor.height ? parseFloat(actor.height) : null,
            skin_tone: actor.skin_tone,
            age: actor.age || null,
            skills: actor.skills || [],
            languages: actor.languages || [],
          }));
          setDbTalents(parsed);
        }
      } catch (err: any) {
        console.error("Failed to query actors:", err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchActors();
  }, []);

  const allTalents = [...dbTalents, ...mockTalents];

  // Dynamic filter application
  const filteredTalents = allTalents.filter((t) => {
    // 1. Text Search query (Name, role, skills, languages)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const nameMatch = t.name.toLowerCase().includes(q);
      const roleMatch = t.role.toLowerCase().includes(q);
      const skillMatch = t.skills.some((s: string) => s.toLowerCase().includes(q));
      const langMatch = t.languages.some((l: string) => l.toLowerCase().includes(q));
      if (!nameMatch && !roleMatch && !skillMatch && !langMatch) return false;
    }

    // 2. Primary Role Filter
    if (selectedRole !== "All Roles") {
      const roleMapping: Record<string, string> = {
        "Actor / Actress": "actor",
        "Director": "director",
        "Cinematographer": "cinematographer",
        "Producer": "producer",
        "Writer": "writer",
        "Editor": "editor",
        "VFX Artist": "vfx",
        "Crew Member": "crew",
      };
      const targetRole = roleMapping[selectedRole];
      if (targetRole && t.role !== targetRole) return false;
    }

    // 3. Age Range Filter
    if (selectedAgeRange !== "All Ages") {
      if (!t.age) return false;
      const age = t.age;
      if (selectedAgeRange === "Under 18" && age >= 18) return false;
      if (selectedAgeRange === "18-25" && (age < 18 || age > 25)) return false;
      if (selectedAgeRange === "26-35" && (age < 26 || age > 35)) return false;
      if (selectedAgeRange === "36-50" && (age < 36 || age > 50)) return false;
      if (selectedAgeRange === "50+" && age <= 50) return false;
    }

    // 4. Height Range Filter (in cm)
    if (selectedHeightRange !== "Any Height") {
      if (!t.height) return false;
      const height = t.height;
      if (selectedHeightRange === "Under 150cm" && height >= 150) return false;
      if (selectedHeightRange === "150cm - 165cm" && (height < 150 || height > 165)) return false;
      if (selectedHeightRange === "166cm - 180cm" && (height < 166 || height > 180)) return false;
      if (selectedHeightRange === "180cm+" && height <= 180) return false;
    }

    // 5. Skin Tone Filter
    if (selectedColorTone !== "All Color Tones") {
      if (!t.skin_tone) return false;
      if (t.skin_tone.toLowerCase() !== selectedColorTone.toLowerCase()) return false;
    }

    // 6. Languages Filter (Matches if actor knows ALL chosen filter languages)
    if (selectedLanguages.length > 0) {
      const matchAll = selectedLanguages.every((lang) =>
        t.languages.some((l: string) => l.toLowerCase() === lang.toLowerCase())
      );
      if (!matchAll) return false;
    }

    // 7. Specialized Skills Filter (Matches if actor has ALL chosen skills)
    if (selectedSkills.length > 0) {
      const matchAll = selectedSkills.every((skill) =>
        t.skills.some((s: string) => s.toLowerCase() === skill.toLowerCase())
      );
      if (!matchAll) return false;
    }

    // 8. Experience (Min/Max)
    if (minExp) {
      if (t.experience_years < parseInt(minExp)) return false;
    }
    if (maxExp) {
      if (t.experience_years > parseInt(maxExp)) return false;
    }

    // 9. Location Query
    if (locationQuery.trim()) {
      if (!t.location.toLowerCase().includes(locationQuery.toLowerCase())) return false;
    }

    return true;
  });

  const toggleLanguageFilter = (lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const toggleSkillFilter = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedRole("All Roles");
    setSelectedAgeRange("All Ages");
    setSelectedHeightRange("Any Height");
    setSelectedColorTone("All Color Tones");
    setSelectedLanguages([]);
    setSelectedSkills([]);
    setMinExp("");
    setMaxExp("");
    setLocationQuery("");
  };

  return (
    <div className="flex-grow pt-28 pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full text-left">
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
            placeholder="Search by name, specialized skills, or languages..."
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </section>

      {/* Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 glass-panel rounded-xl p-6 lg:sticky lg:top-32">
          <div className="flex items-center justify-between mb-6 border-b border-white/10 pb-4">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">Filters</h2>
            <button
              onClick={handleResetFilters}
              className="font-button-text text-button-text text-primary/70 hover:text-primary transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="space-y-6">
            
            {/* Primary Role Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Primary Role
              </label>
              <div className="relative">
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md text-on-surface"
                >
                  <option className="bg-surface text-on-surface">All Roles</option>
                  <option className="bg-surface text-on-surface">Actor / Actress</option>
                  <option className="bg-surface text-on-surface">Director</option>
                  <option className="bg-surface text-on-surface">Cinematographer</option>
                  <option className="bg-surface text-on-surface">Producer</option>
                  <option className="bg-surface text-on-surface">Writer</option>
                  <option className="bg-surface text-on-surface">Editor</option>
                  <option className="bg-surface text-on-surface">VFX Artist</option>
                  <option className="bg-surface text-on-surface">Crew Member</option>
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
                <select
                  value={selectedAgeRange}
                  onChange={(e) => setSelectedAgeRange(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md text-on-surface"
                >
                  <option className="bg-surface text-on-surface">All Ages</option>
                  <option className="bg-surface text-on-surface">Under 18</option>
                  <option className="bg-surface text-on-surface">18-25</option>
                  <option className="bg-surface text-on-surface">26-35</option>
                  <option className="bg-surface text-on-surface">36-50</option>
                  <option className="bg-surface text-on-surface">50+</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Height Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Height Range
              </label>
              <div className="relative">
                <select
                  value={selectedHeightRange}
                  onChange={(e) => setSelectedHeightRange(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md text-on-surface"
                >
                  <option className="bg-surface text-on-surface">Any Height</option>
                  <option className="bg-surface text-on-surface font-label-caps">Under 150cm</option>
                  <option className="bg-surface text-on-surface font-label-caps">150cm - 165cm</option>
                  <option className="bg-surface text-on-surface font-label-caps">166cm - 180cm</option>
                  <option className="bg-surface text-on-surface font-label-caps">180cm+</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Skin Tone Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Color Tone
              </label>
              <div className="relative">
                <select
                  value={selectedColorTone}
                  onChange={(e) => setSelectedColorTone(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-on-surface appearance-none focus:border-secondary-container focus:ring-1 focus:ring-secondary-container/50 outline-none cursor-pointer font-body-md text-on-surface"
                >
                  <option className="bg-surface text-on-surface">All Color Tones</option>
                  <option className="bg-surface text-on-surface">Fair</option>
                  <option className="bg-surface text-on-surface">Medium</option>
                  <option className="bg-surface text-on-surface">Olive</option>
                  <option className="bg-surface text-on-surface">Brown</option>
                  <option className="bg-surface text-on-surface">Dark</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            {/* Languages Multi-Select Pills */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Languages Spoken
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto scrollbar-thin p-1 bg-white/[0.02] border border-white/5 rounded">
                {commonLanguages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleLanguageFilter(lang)}
                    className={`px-2.5 py-1 rounded text-[10px] font-label-caps transition-all cursor-pointer ${
                      selectedLanguages.includes(lang)
                        ? "bg-primary text-[#0F1115] font-bold"
                        : "bg-surface border border-white/10 text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {/* Specialized Skills checkboxes */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Specialized Skills
              </label>
              <div className="space-y-2 max-h-40 overflow-y-auto p-1 border border-white/5 rounded">
                {commonSkills.map((skill) => (
                  <label key={skill} className="flex items-center gap-3 cursor-pointer group select-none text-xs">
                    <input
                      type="checkbox"
                      checked={selectedSkills.includes(skill)}
                      onChange={() => toggleSkillFilter(skill)}
                      className="form-checkbox rounded bg-surface border-white/10 text-primary focus:ring-primary h-4 w-4"
                    />
                    <span className="text-on-surface group-hover:text-primary transition-colors text-on-surface-variant">
                      {skill}
                    </span>
                  </label>
                ))}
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
                  value={minExp}
                  onChange={(e) => setMinExp(e.target.value)}
                />
                <span className="text-on-surface-variant self-center">-</span>
                <input
                  className="w-1/2 bg-surface border border-white/10 rounded py-2 px-3 text-on-surface focus:border-secondary-container outline-none font-body-md placeholder:text-on-surface-variant/50"
                  placeholder="Max"
                  type="number"
                  value={maxExp}
                  onChange={(e) => setMaxExp(e.target.value)}
                />
              </div>
            </div>

            {/* Location Filter */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Location Base
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">
                  location_on
                </span>
                <input
                  className="w-full bg-surface border border-white/10 rounded py-2 pl-9 pr-3 text-on-surface focus:border-secondary-container outline-none font-body-md"
                  placeholder="City or Region"
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                />
              </div>
            </div>

          </div>
        </aside>

        {/* Main Content Area: Talent Grid */}
        <div className="lg:col-span-9">
          <div className="flex justify-between items-end mb-6">
            <p className="text-on-surface-variant font-body-md">
              Showing <span className="text-on-surface font-semibold">{filteredTalents.length}</span> elite professionals
            </p>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredTalents.map((talent) => (
              <Link
                key={talent.id}
                href={`/talent/${talent.id}`}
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
                      <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold truncate max-w-[180px]">
                        {talent.name}
                      </h3>
                      <p className="font-label-caps text-label-caps text-primary tracking-widest mt-1 capitalize">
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
                      {talent.experience_years} yrs
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {filteredTalents.length === 0 && (
            <div className="text-center py-20 bg-surface-container/20 rounded-xl border border-white/5">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">search_off</span>
              <p className="text-sm text-on-surface-variant">No talents match the chosen filter configuration.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
