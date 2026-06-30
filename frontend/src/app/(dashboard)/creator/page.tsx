"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export default function CreatorDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);

  // Profile Form States
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [projectName, setProjectName] = useState("");
  const [selectedRole, setSelectedRole] = useState("actor");
  const [customRole, setCustomRole] = useState("");
  const [isActorProfile, setIsActorProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

  const roles = [
    { label: "Actor / Actress", value: "actor" },
    { label: "Director", value: "director" },
    { label: "Producer", value: "producer" },
    { label: "Writer", value: "writer" },
    { label: "Editor", value: "editor" },
    { label: "DoP (Cinematographer)", value: "cinematographer" },
    { label: "Music / Composer", value: "music" },
    { label: "VFX Artist", value: "vfx" },
    { label: "Crew Member", value: "crew" },
    { label: "Specify Custom Role...", value: "specify" },
  ];

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) throw profileError;

      setProfile(data);
      if (data) {
        setFullName(data.full_name || "");
        setBio(data.bio || "");
        setProjectName(data.project_name || "");
        
        // Match default roles, otherwise default to specify
        const standardValues = roles.map(r => r.value);
        if (standardValues.includes(data.role)) {
          setSelectedRole(data.role);
          setCustomRole("");
        } else if (data.role) {
          setSelectedRole("specify");
          setCustomRole(data.role);
        }
      }
    } catch (err: any) {
      console.error("Error fetching profile details:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/creator");
        return;
      }
      setUser(session.user);
      fetchProfile(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.push("/login?redirectTo=/creator");
        return;
      }
      setUser(session.user);
      fetchProfile(session.user.id);
    });

    return () => subscription.unsubscribe();
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      if (!fullName.trim()) throw new Error("Full Name is required.");

      const roleToSave = selectedRole === "specify" ? customRole.trim() : selectedRole;
      if (!roleToSave) throw new Error("Please specify your creative role.");

      const isActor = selectedRole === "actor" || (selectedRole === "specify" && isActorProfile);

      // 1. Update the base profiles record
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          role: roleToSave,
          bio: isActor ? "" : bio.trim(),
          project_name: isActor ? "Actor Profile: " + fullName.trim() : projectName.trim(),
        })
        .eq("id", user.id);

      if (updateError) throw updateError;

      // 2. If it is an actor profile, initialize a blank record in actor_profiles table
      if (isActor) {
        const { error: actorError } = await supabase
          .from("actor_profiles")
          .upsert({
            user_id: user.id,
            name: fullName.trim(),
            experience_years: 0,
            skills: [],
            languages: [],
            photos: [],
            previous_work_links: [],
            social_links: {},
            awards: []
          }, { onConflict: "user_id" });

        if (actorError) throw actorError;
      }

      setSuccess("Creator profile initialized successfully!");
      // Re-fetch profile to refresh layout
      await fetchProfile(user.id);
    } catch (err: any) {
      setError(err.message || "Failed to save profile details.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center w-full relative z-10 py-40">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Loading workspace details...</p>
      </div>
    );
  }

  // If role is still 'user' (meaning they have not set up their creator profile details yet)
  const isProfileSetupRequired = !profile || profile.role === "user";

  const isActor = selectedRole === "actor" || (selectedRole === "specify" && isActorProfile);

  return (
    <div className="flex-grow w-full max-w-container-max mx-auto relative z-10 py-32 px-margin-mobile md:px-margin-desktop">
      {isProfileSetupRequired ? (
        /* Create Profile Onboarding View */
        <div className="max-w-2xl mx-auto bg-surface-container/60 backdrop-blur-2xl border border-white/10 rounded-xl p-8 md:p-10 shadow-2xl relative animate-fade-in text-left">
          <div className="mb-8">
            <h1 className="font-headline-md text-headline-md text-primary mb-2">Set Up Your Creator Workspace</h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Initialize your creative workspace and role to unlock your dashboard and portfolio.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-error/15 border border-error/30 text-error text-sm rounded-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-primary/10 border border-primary/30 text-primary text-sm rounded-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-base">check_circle</span>
              <span>{success}</span>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSaveProfile}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                  placeholder="Stanley Kubrick"
                  type="text"
                  required
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block">Creative Role</label>
                <select
                  value={selectedRole}
                  onChange={(e) => {
                    setSelectedRole(e.target.value);
                    if (e.target.value === "actor") {
                      setIsActorProfile(true);
                    }
                  }}
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                  required
                  disabled={saving}
                >
                  {roles.map((r) => (
                    <option key={r.value} value={r.value} className="bg-surface-container text-on-surface">
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedRole === "specify" && (
              <div className="space-y-4 animate-fade-in p-4 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block">Specify Custom Role</label>
                  <input
                    type="text"
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g. Voice Actor, Colorist, Foley Artist"
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    required
                    disabled={saving}
                  />
                </div>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isActorProfile}
                    onChange={(e) => setIsActorProfile(e.target.checked)}
                    className="form-checkbox rounded bg-surface border-white/10 text-primary focus:ring-primary focus:ring-offset-background h-5 w-5 cursor-pointer"
                  />
                  <span className="text-sm text-on-surface-variant hover:text-on-surface transition-colors">
                    This is an Actor Profile (for casting details, specs, and showreels)
                  </span>
                </label>
              </div>
            )}

            {!isActor && (
              <div className="space-y-6 animate-fade-in">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block">Project/Venture Name</label>
                  <input
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    placeholder="e.g. Neon Horizon"
                    type="text"
                    required
                    disabled={saving}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block">Creator Bio</label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[100px] resize-y"
                    placeholder="Describe your creative journey or venture goals..."
                    disabled={saving}
                  />
                </div>
              </div>
            )}

            <button
              className="w-full bg-primary text-[#0F1115] font-button-text text-button-text py-3.5 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-[0.98] disabled:opacity-50 font-bold cursor-pointer"
              type="submit"
              disabled={saving}
            >
              {saving ? "Initializing..." : "Initialize Creator Workspace"}
            </button>
          </form>
        </div>
      ) : (
        /* Full Dashboard View */
        <div className="space-y-8 animate-fade-in text-left">
          {/* Header Area */}
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/5">
            <div>
              <p className="font-label-caps text-label-caps text-primary mb-2">
                Workspace: {profile?.role?.toUpperCase()} ({profile?.full_name})
              </p>
              <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">
                Project: {profile?.project_name || "Neon Horizon"}
              </h1>
            </div>
            <Link
              href="/creator/portfolio"
              className="bg-primary text-[#0F1115] hover:bg-primary-container transition-all duration-200 font-button-text text-button-text px-6 py-3 rounded flex items-center gap-2 group font-bold"
            >
              <span className="material-symbols-outlined text-[18px]">folder_open</span>
              Actor Workspace
            </Link>
          </header>

          {/* Minimalist Dashboard Placeholder */}
          <div className="max-w-2xl bg-[#1C1F26]/40 backdrop-blur-[20px] border border-white/5 rounded-xl p-8 shadow-2xl">
            <h3 className="font-headline-sm text-headline-sm text-primary mb-4 font-bold flex items-center gap-2">
              <span className="material-symbols-outlined">dashboard</span>
              Creator Studio Dashboard
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed mb-6">
              Welcome to your Creator Workspace. Your profile is set up. You can manage your professional portfolio casting card, media stills, and external website links by visiting your workspace.
            </p>
            <div className="flex gap-4">
              <Link
                href="/creator/portfolio"
                className="bg-transparent border border-white/10 hover:border-primary hover:text-primary transition-all duration-200 font-button-text text-button-text px-5 py-2.5 rounded-lg flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">edit_note</span>
                Edit Portfolio
              </Link>
              <Link
                href="/creator/analytics"
                className="bg-transparent border border-white/10 hover:border-primary hover:text-primary transition-all duration-200 font-button-text text-button-text px-5 py-2.5 rounded-lg flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">monitoring</span>
                View Analytics
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
