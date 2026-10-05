"use client";

import Link from "next/link";
import Avatar from "@/components/Avatar";
import InfoTooltip from "@/components/InfoTooltip";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { ALL_LANGUAGES, ALL_COUNTRIES, getStatesForCountry } from "@/lib/constants";
import { errorMessage } from "@/lib/types";
import type { ActorProfile } from "@/lib/types";
import type { User } from "@supabase/supabase-js";

/** An actor_profiles row joined with the owning profile. */
type TalentRow = ActorProfile & { profiles?: { role: string | null; is_subscribed: boolean | null } | null };

/** The flattened shape the directory cards and filters actually use. */
interface TalentCard {
  id: string;
  name: string;
  role: string;
  rating: string;
  location: string;
  experience_years: number;
  image: string;
  height: number | null;
  skin_tone: string | null | undefined;
  age: number | null;
  skills: string[];
  languages: string[];
  external_portfolio_url: string | null;
  is_subscribed?: boolean;
}


// Age is derived from dob rather than read from a stored number, so it stays
// correct as time passes.
function ageFromDob(dob: string | null | undefined): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age -= 1;

  return age >= 0 && age < 120 ? age : null;
}

// height is a free-text column, so values like "175", "175 cm" and "5'10\"" all
// occur. Only a plausible centimetre value can drive the cm filters — anything
// else (a feet-and-inches string, for instance) would silently match nothing.
function parseHeightCm(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const match = String(raw).match(/\d+(\.\d+)?/);
  if (!match) return null;
  const value = parseFloat(match[0]);
  return Number.isFinite(value) && value >= 50 && value <= 260 ? value : null;
}

export default function TalentDiscoveryPage() {
  const [dbTalents, setDbTalents] = useState<TalentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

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

  const commonSkills = [
    "Method Acting", "Classical", "Improvisation", "Mime", "Physical Theatre",
    "Screen Acting", "Stunt Driving", "Dialect Mastery", "Voice Acting",
    "Motion Capture", "Stage Combat", "Dance", "Singing", "Acrobatics",
    "Horse Riding", "Underwater Acting", "Comedy", "Dramaturgy",
  ];
  const [skillSearch, setSkillSearch] = useState("");
  const [showSkillDropdown, setShowSkillDropdown] = useState(false);
  const filteredSkillOptions = commonSkills.filter(
    (s) => s.toLowerCase().includes(skillSearch.toLowerCase()) && !selectedSkills.includes(s)
  );
  const addCustomSkillFilter = () => {
    const trimmed = skillSearch.trim();
    if (trimmed && !selectedSkills.includes(trimmed)) {
      setSelectedSkills((prev) => [...prev, trimmed]);
    }
    setSkillSearch("");
    setShowSkillDropdown(false);
  };
  const [langSearch, setLangSearch] = useState("");
  const [showLangDropdown, setShowLangDropdown] = useState(false);
  const filteredLangOptions = ALL_LANGUAGES.filter(
    (l) => l.toLowerCase().includes(langSearch.toLowerCase()) && !selectedLanguages.includes(l)
  );

  // Country + State filter
  const [selectedFilterCountry, setSelectedFilterCountry] = useState("");
  const [selectedFilterState, setSelectedFilterState] = useState("");
  const [customFilterCountry, setCustomFilterCountry] = useState("");
  const [customFilterState, setCustomFilterState] = useState("");
  const [filterCountrySearch, setFilterCountrySearch] = useState<string | null>(null);
  const [showFilterCountryDropdown, setShowFilterCountryDropdown] = useState(false);
  const [filterStateSearch, setFilterStateSearch] = useState<string | null>(null);
  const [showFilterStateDropdown, setShowFilterStateDropdown] = useState(false);
  const filterCountryOptions = ALL_COUNTRIES.filter(
    (c) => c.toLowerCase().includes((filterCountrySearch ?? "").toLowerCase())
  );
  const filterStateOptions = getStatesForCountry(
    selectedFilterCountry === "Others" ? "" : selectedFilterCountry
  ).filter((s) => s.toLowerCase().includes((filterStateSearch ?? "").toLowerCase()));
  const effectiveFilterCountry = selectedFilterCountry === "Others" ? customFilterCountry : selectedFilterCountry;
  const effectiveFilterState = selectedFilterState === "Others" ? customFilterState : selectedFilterState;


  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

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
          const parsed: TalentCard[] = data.map((actor: TalentRow) => ({
            id: actor.user_id,
            name: actor.name || "Unnamed creator",
            role: actor.profiles?.role || actor.actor_type || "actor",
            rating: "5.0",
            location: actor.location || "Not specified",
            experience_years: actor.experience_years || 0,
            // No stand-in face. Avatar renders initials when this is empty —
            // one shared AI headshot made four different people look identical.
            image: actor.photo_url || "",
            // height is stored as free text ("175", "175cm", "5'10\""). Pull the
            // first number out, and only trust it if it reads as centimetres —
            // otherwise the cm filters silently match nothing.
            height: parseHeightCm(actor.height),
            skin_tone: actor.skin_tone,
            // Prefer a live calculation from dob so ages stay correct over time;
            // fall back to the stored age column.
            age: ageFromDob(actor.dob) ?? (Number(actor.age) || null),
            skills: actor.skills || [],
            languages: actor.languages || [],
            external_portfolio_url: actor.social_links?.deployment_url || null,
            is_subscribed: Boolean(actor.profiles?.is_subscribed),
          }));
          setDbTalents(parsed);

        }
      } catch (err) {
        console.error("Failed to query actors:", errorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    fetchActors();
    return () => subscription.unsubscribe();
  }, []);

  // Only use real DB profiles — no hardcoded mock data
  const filteredTalents = dbTalents.filter((t) => {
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

    // 7. Specialized Skills Filter (Matches if actor has ANY of the chosen skills)
    if (selectedSkills.length > 0) {
      const matchAny = selectedSkills.some((skill) =>
        t.skills.some((s: string) => s.toLowerCase() === skill.toLowerCase())
      );
      if (!matchAny) return false;
    }

    // 8. Experience (Min/Max)
    if (minExp) {
      if (t.experience_years < parseInt(minExp)) return false;
    }
    if (maxExp) {
      if (t.experience_years > parseInt(maxExp)) return false;
    }

    // 9. Country / State filter
    if (effectiveFilterCountry) {
      if (!t.location.toLowerCase().includes(effectiveFilterCountry.toLowerCase())) return false;
    }
    if (effectiveFilterState) {
      if (!t.location.toLowerCase().includes(effectiveFilterState.toLowerCase())) return false;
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
    setSelectedFilterCountry("");
    setSelectedFilterState("");
    setCustomFilterCountry("");
    setCustomFilterState("");
    setFilterCountrySearch(null);
    setFilterStateSearch(null);
  };

  const activeFilterCount = [
    selectedRole !== "All Roles",
    selectedAgeRange !== "All Ages",
    selectedHeightRange !== "Any Height",
    selectedColorTone !== "All Color Tones",
    selectedLanguages.length > 0,
    selectedSkills.length > 0,
    Boolean(minExp || maxExp),
    Boolean(effectiveFilterCountry || effectiveFilterState),
  ].filter(Boolean).length;

  return (
    <div className="flex-grow pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full text-left">
      {/* Search & Hero Section */}
      <section className="mb-6 sm:mb-8 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 mb-4">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-primary font-label-caps tracking-[0.25em] uppercase text-xs font-bold">
            Arishu Creator Hub • Arish Through
          </span>
        </div>
        <h1 className="font-display-lg text-3xl sm:text-4xl md:text-5xl text-white uppercase font-extrabold tracking-tight mb-3">
          Discover Extraordinary <span className="text-gold-accent">Talent</span>
        </h1>
        <p className="text-on-surface-variant/80 text-sm sm:text-base max-w-xl mb-6 font-body-md">
          Connect directly with verified actors, directors, screenwriters, and creative visionaries within the Arishu Creator Hub ecosystem.
        </p>
        <div className="w-full max-w-3xl relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, role, skills, or language..."
            className="w-full bg-surface border border-white/10 rounded-xl py-4 pl-12 pr-4 text-on-surface focus:border-primary outline-none text-base shadow-xl"
          />
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant">
            search
          </span>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface text-sm"
            >
              ✕
            </button>
          )}
        </div>
      </section>

      {/* Top Filter Bar: [ Filters ] button + Count + Active Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 bg-surface-container/20 border border-white/5 rounded-2xl p-4 md:p-5 backdrop-blur-sm">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-[#0F1115] hover:bg-surface-tint active:scale-95 transition-all text-sm font-bold shadow-lg shadow-primary/20 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">tune</span>
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-[#0F1115] text-primary font-black">
                {activeFilterCount}
              </span>
            )}
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs text-on-surface-variant hover:text-primary transition-colors cursor-pointer underline ml-2"
            >
              Reset all filters ({activeFilterCount})
            </button>
          )}
        </div>

        <p className="text-on-surface-variant font-body-md text-sm">
          Showing <span className="text-on-surface font-semibold">{filteredTalents.length}</span> elite professionals
        </p>
      </div>

      {/* Side Drawer Panel (Slide-Over) */}
      {isFilterDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
          {/* Backdrop */}
          <div
            onClick={() => setIsFilterDrawerOpen(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-[#12141A] border-l border-white/10 shadow-2xl flex flex-col justify-between">
              {/* Drawer Header */}
              <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between bg-surface/50">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-2xl">tune</span>
                  <h2 id="slide-over-title" className="text-lg font-bold text-white uppercase tracking-wider">
                    Talent Filters
                  </h2>
                  <InfoTooltip
                    content="Filter actors and creatives by primary role, demographic specs, spoken languages, and professional skillsets."
                  />
                  {activeFilterCount > 0 && (
                    <span className="px-2 py-0.5 text-[11px] rounded-full bg-primary/20 text-primary border border-primary/30 font-bold ml-1">
                      {activeFilterCount} active
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="text-xs text-primary/80 hover:text-primary transition-colors mr-2 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsFilterDrawerOpen(false)}
                    className="p-1.5 text-on-surface-variant hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                    aria-label="Close filters"
                  >
                    <span className="material-symbols-outlined text-2xl">close</span>
                  </button>
                </div>
              </div>

              {/* Drawer Body — Filter Controls */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">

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

            {/* Languages Multi-Select — Searchable Dropdown */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Languages Spoken
              </label>
              {/* Selected pills */}
              {selectedLanguages.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-1">
                  {selectedLanguages.map((lang) => (
                    <span key={lang} className="flex items-center gap-1 bg-primary/20 border border-primary text-primary px-2 py-0.5 rounded-full text-[10px] font-bold">
                      {lang}
                      <button type="button" onClick={() => toggleLanguageFilter(lang)} className="hover:text-error transition-colors leading-none">
                        <span className="material-symbols-outlined text-[12px]">close</span>
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {/* Searchable dropdown */}
              <div className="relative">
                <input
                  type="text"
                  value={langSearch}
                  onChange={(e) => { setLangSearch(e.target.value); setShowLangDropdown(true); }}
                  onFocus={() => setShowLangDropdown(true)}
                  placeholder="Search language..."
                  className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-xs text-on-surface focus:border-primary outline-none transition-all"
                />
                {showLangDropdown && filteredLangOptions.length > 0 && (
                  <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-44 overflow-y-auto">
                    {filteredLangOptions.slice(0, 50).map((lang) => (
                      <button
                        key={lang} type="button"
                        onMouseDown={(e) => { e.preventDefault(); toggleLanguageFilter(lang); setLangSearch(""); setShowLangDropdown(false); }}
                        className="w-full text-left px-3 py-2 text-xs text-on-surface-variant hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Specialized Skills — searchable multi-select dropdown */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Specialized Skills
              </label>

              {/* Selected skill pills */}
              {selectedSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-1">
                  {selectedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-primary/15 border border-primary/40 text-primary"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => setSelectedSkills((prev) => prev.filter((s) => s !== skill))}
                        className="hover:text-error transition-colors leading-none ml-0.5"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Searchable dropdown input */}
              <div className="relative">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={skillSearch}
                    onChange={(e) => { setSkillSearch(e.target.value); setShowSkillDropdown(true); }}
                    onFocus={() => setShowSkillDropdown(true)}
                    onBlur={() => setTimeout(() => setShowSkillDropdown(false), 150)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomSkillFilter(); } }}
                    placeholder="Search or add skill..."
                    className="flex-1 bg-surface border border-white/10 rounded py-2 px-3 text-xs text-on-surface focus:border-primary focus:outline-none placeholder:text-on-surface-variant/50"
                  />
                  {skillSearch.trim() && !commonSkills.includes(skillSearch.trim()) && !selectedSkills.includes(skillSearch.trim()) && (
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); addCustomSkillFilter(); }}
                      className="px-3 py-1.5 bg-primary text-[#0F1115] text-[10px] font-bold rounded cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  )}
                </div>

                {/* Dropdown list */}
                {showSkillDropdown && filteredSkillOptions.length > 0 && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                    {filteredSkillOptions.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); setSelectedSkills((prev) => [...prev, skill]); setSkillSearch(""); setShowSkillDropdown(false); }}
                        className="w-full text-left px-3 py-2 text-xs text-on-surface-variant hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        {skill}
                      </button>
                    ))}
                  </div>
                )}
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

            {/* Location Filter — Country + State cascade */}
            <div className="flex flex-col gap-2">
              <label className="font-label-caps text-label-caps text-on-surface-variant">
                Location
              </label>

              {/* Country */}
              <div>
                <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/50 mb-1">Country</p>
                <div className="relative">
                  <input
                    type="text"
                    value={filterCountrySearch ?? selectedFilterCountry}
                    onChange={(e) => { setFilterCountrySearch(e.target.value); setShowFilterCountryDropdown(true); }}
                    onFocus={() => { setFilterCountrySearch(selectedFilterCountry); setShowFilterCountryDropdown(true); }}
                    onBlur={() => setTimeout(() => setShowFilterCountryDropdown(false), 150)}
                    placeholder="Search country..."
                    className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-xs text-on-surface focus:border-primary outline-none transition-all"
                  />
                  {showFilterCountryDropdown && filterCountryOptions.length > 0 && (
                    <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-44 overflow-y-auto">
                      {/* Clear option */}
                      {selectedFilterCountry && (
                        <button type="button"
                          onMouseDown={(e) => { e.preventDefault(); setSelectedFilterCountry(""); setSelectedFilterState(""); setFilterCountrySearch(null); setShowFilterCountryDropdown(false); }}
                          className="w-full text-left px-3 py-2 text-xs text-error/70 hover:bg-error/10 transition-colors border-b border-white/5"
                        >✕ Clear filter</button>
                      )}
                      {filterCountryOptions.slice(0, 80).map((c) => (
                        <button key={c} type="button"
                          onMouseDown={(e) => { e.preventDefault(); setSelectedFilterCountry(c); setSelectedFilterState(""); setCustomFilterCountry(""); setCustomFilterState(""); setFilterCountrySearch(null); setShowFilterCountryDropdown(false); }}
                          className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                            c === "Others" ? "text-primary font-bold border-t border-white/10" :
                            selectedFilterCountry === c ? "bg-primary/10 text-primary" :
                            "text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                          }`}
                        >
                          {c === "Others" ? "✦ Others (specify)" : c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {selectedFilterCountry === "Others" && (
                  <input type="text" value={customFilterCountry}
                    onChange={(e) => setCustomFilterCountry(e.target.value)}
                    placeholder="Type your country..."
                    className="w-full mt-1 bg-surface border border-primary/40 rounded py-2 px-3 text-xs text-on-surface focus:border-primary outline-none"
                  />
                )}
              </div>

              {/* State — only shows when country is selected */}
              {selectedFilterCountry && (
                <div>
                  <p className="text-[9px] uppercase tracking-widest text-on-surface-variant/50 mb-1">State / Province</p>
                  <div className="relative">
                    <input
                      type="text"
                      value={filterStateSearch ?? selectedFilterState}
                      onChange={(e) => { setFilterStateSearch(e.target.value); setShowFilterStateDropdown(true); }}
                      onFocus={() => { setFilterStateSearch(selectedFilterState); setShowFilterStateDropdown(true); }}
                      onBlur={() => setTimeout(() => setShowFilterStateDropdown(false), 150)}
                      placeholder="Search state..."
                      className="w-full bg-surface border border-white/10 rounded py-2 px-3 text-xs text-on-surface focus:border-primary outline-none transition-all"
                    />
                    {showFilterStateDropdown && filterStateOptions.length > 0 && (
                      <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-44 overflow-y-auto">
                        {selectedFilterState && (
                          <button type="button"
                            onMouseDown={(e) => { e.preventDefault(); setSelectedFilterState(""); setFilterStateSearch(null); setShowFilterStateDropdown(false); }}
                            className="w-full text-left px-3 py-2 text-xs text-error/70 hover:bg-error/10 transition-colors border-b border-white/5"
                          >✕ Clear state</button>
                        )}
                        {filterStateOptions.map((s) => (
                          <button key={s} type="button"
                            onMouseDown={(e) => { e.preventDefault(); setSelectedFilterState(s); setCustomFilterState(""); setFilterStateSearch(null); setShowFilterStateDropdown(false); }}
                            className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                              s === "Others" ? "text-primary font-bold border-t border-white/10" :
                              selectedFilterState === s ? "bg-primary/10 text-primary" :
                              "text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                            }`}
                          >
                            {s === "Others" ? "✦ Others (specify)" : s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {selectedFilterState === "Others" && (
                    <input type="text" value={customFilterState}
                      onChange={(e) => setCustomFilterState(e.target.value)}
                      placeholder="Type your state..."
                      className="w-full mt-1 bg-surface border border-primary/40 rounded py-2 px-3 text-xs text-on-surface focus:border-primary outline-none"
                    />
                  )}
                </div>
              )}

              {/* Active filter badge */}
              {(effectiveFilterCountry || effectiveFilterState) && (
                <div className="flex items-center gap-1 flex-wrap mt-1">
                  {effectiveFilterCountry && (
                    <span className="text-[10px] bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full">
                      {effectiveFilterCountry}
                    </span>
                  )}
                  {effectiveFilterState && (
                    <span className="text-[10px] bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full">
                      {effectiveFilterState}
                    </span>
                  )}
                </div>
              )}
            </div>


              </div>

              {/* Drawer Footer */}
              <div className="p-5 border-t border-white/10 bg-surface/80 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-white/10 text-on-surface-variant hover:text-white hover:border-white/20 text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-primary text-[#0F1115] hover:bg-surface-tint text-xs font-bold uppercase tracking-wider transition-all shadow-md"
                >
                  Show {filteredTalents.length} Results
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area: Full-Width Talent Grid */}
      <div className="w-full">
        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredTalents.map((talent) => (
              <Link
                key={talent.id}
                href={`/talent/${talent.id}`}
                className="group relative h-96 rounded-xl overflow-hidden cursor-pointer border border-white/5 hover:border-primary/30 transition-colors duration-300"
              >

                {/* A background-image cannot fall back, so an empty photo_url
                    produced a blank tile. Avatar renders the person's initials
                    instead — previously every such profile shared one
                    AI-generated headshot, so four people looked identical. */}
                <Avatar
                  src={talent.image}
                  name={talent.name}
                  size="lg"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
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

          {/* Empty state */}
          {!loading && dbTalents.length === 0 && (
            <div className="text-center py-24 bg-surface-container/20 rounded-xl border border-white/5">
              <span className="material-symbols-outlined text-5xl text-on-surface-variant mb-4 block">person_search</span>
              <h3 className="font-headline-sm text-on-surface mb-2">No Profiles Yet</h3>
              <p className="text-sm text-on-surface-variant max-w-sm mx-auto mb-6">
                Be the first to join! Create your creator profile and get discovered by filmmakers worldwide.
              </p>
              <Link href={user ? "/creator" : "/login?redirectTo=/creator"} className="bg-primary text-[#0F1115] font-button-text text-button-text px-6 py-2.5 rounded hover:bg-surface-tint transition-all inline-block">
                Join as a Creator
              </Link>
            </div>
          )}

          {!loading && dbTalents.length > 0 && filteredTalents.length === 0 && (
            <div className="text-center py-20 bg-surface-container/20 rounded-xl border border-white/5">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant mb-2">search_off</span>
              <p className="text-sm text-on-surface-variant mb-4">No talents match the chosen filter configuration.</p>
              <button
                onClick={handleResetFilters}
                className="text-xs text-primary font-bold uppercase tracking-wider hover:underline"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </div>
  );
}
