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
  const [selectedRole, setSelectedRole] = useState("director");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Actor-specific States
  const [actorDob, setActorDob] = useState("");
  const [genderSelected, setGenderSelected] = useState("male");
  const [customGender, setCustomGender] = useState("");
  const [actorLocation, setActorLocation] = useState("");
  const [actorEmail, setActorEmail] = useState("");
  const [actorExperience, setActorExperience] = useState("0");
  const [actorType, setActorType] = useState("Film"); // Film / TV / Web
  const [actorSkills, setActorSkills] = useState(""); // comma separated acting style
  const [actorLanguages, setActorLanguages] = useState(""); // comma separated languages
  const [availabilityStatus, setAvailabilityStatus] = useState("available");
  const [actorHeight, setActorHeight] = useState("");
  const [actorWeight, setActorWeight] = useState("");
  const [skinToneSelected, setSkinToneSelected] = useState("medium");
  const [customSkinTone, setCustomSkinTone] = useState("");

  // Paid Subscription gated states
  const [actorPhotoUrl, setActorPhotoUrl] = useState("");
  const [actorPhotos, setActorPhotos] = useState<string[]>([]);
  const [showreelUrl, setShowreelUrl] = useState("");
  const [previousWorkLinks, setPreviousWorkLinks] = useState<string[]>([]);
  const [singleWorkLink, setSingleWorkLink] = useState("");

  // Socials & Achievements
  const [instagramLink, setInstagramLink] = useState("");
  const [twitterLink, setTwitterLink] = useState("");
  const [imdbLink, setImdbLink] = useState("");
  const [actorAwards, setActorAwards] = useState("");

  // Active Tab for Actor details
  const [activeTab, setActiveTab] = useState<"basic" | "professional" | "physical" | "portfolio" | "socials">("basic");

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
  ];

  const isSubscribed = profile?.is_subscribed || false;

  const handleFileUpload = async (file: File, folder: string) => {
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${user.id}/${Math.random()}.${fileExt}`;
      const filePath = `${folder}/${fileName}`;

      const { data, error: uploadErr } = await supabase.storage
        .from("actor-photos")
        .upload(filePath, file);

      if (uploadErr) throw uploadErr;

      const { data: { publicUrl } } = supabase.storage
        .from("actor-photos")
        .getPublicUrl(filePath);

      return publicUrl;
    } catch (err: any) {
      console.error("Storage upload failure:", err.message);
      setError("Failed to upload image. Please verify you have created a public bucket named 'actor-photos' in your Supabase storage.");
      return null;
    }
  };

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership");
      return;
    }
    const file = e.target.files?.[0];
    if (file) {
      const url = await handleFileUpload(file, "profile");
      if (url) setActorPhotoUrl(url);
    }
  };

  const handleMultiplePhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership");
      return;
    }
    const files = e.target.files;
    if (files) {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const url = await handleFileUpload(files[i], "portfolio");
        if (url) urls.push(url);
      }
      setActorPhotos(prev => [...prev, ...urls]);
    }
  };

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
        setSelectedRole(data.role !== "user" ? data.role : "actor");

        if (data.role === "actor") {
          const { data: actorData, error: actorError } = await supabase
            .from("actor_profiles")
            .select("*")
            .eq("user_id", userId)
            .maybeSingle();

          if (actorError) throw actorError;

          if (actorData) {
            setActorDob(actorData.dob || "");
            
            const genders = ["male", "female", "trans", "others"];
            if (genders.includes(actorData.gender)) {
              setGenderSelected(actorData.gender);
              setCustomGender("");
            } else if (actorData.gender) {
              setGenderSelected("specify");
              setCustomGender(actorData.gender);
            }

            setActorLocation(actorData.location || "");
            setActorEmail(actorData.email || "");
            setActorExperience(actorData.experience_years?.toString() || "0");
            setActorType(actorData.actor_type || "Film");
            setActorSkills(actorData.skills?.join(", ") || "");
            setActorLanguages(actorData.languages?.join(", ") || "");
            setAvailabilityStatus(actorData.availability_status || "available");
            setActorHeight(actorData.height || "");
            setActorWeight(actorData.weight || "");

            const tones = ["fair", "medium", "olive", "brown", "dark"];
            if (tones.includes(actorData.skin_tone)) {
              setSkinToneSelected(actorData.skin_tone);
              setCustomSkinTone("");
            } else if (actorData.skin_tone) {
              setSkinToneSelected("specify");
              setCustomSkinTone(actorData.skin_tone);
            }

            setActorPhotoUrl(actorData.photo_url || "");
            setActorPhotos(actorData.photos || []);
            setShowreelUrl(actorData.showreel_url || "");
            setPreviousWorkLinks(actorData.previous_work_links || []);
            setInstagramLink(actorData.social_links?.instagram || "");
            setTwitterLink(actorData.social_links?.twitter || "");
            setImdbLink(actorData.social_links?.imdb || "");
            setActorAwards(actorData.awards?.join(", ") || "");
          }
        }
      }
    } catch (err: any) {
      console.error("Error fetching profile details:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // 1. Get current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/creator");
        return;
      }
      setUser(session.user);
      fetchProfile(session.user.id);
    });

    // 2. Listen for auth changes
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

      if (selectedRole !== "actor" && !projectName.trim()) {
        throw new Error("Project Name is required.");
      }

      // Update the base profiles record
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          role: selectedRole,
          bio: bio.trim(),
          project_name: selectedRole === "actor" ? "Actor Profile: " + fullName.trim() : projectName.trim(),
        })
        .eq("id", user.id);

      if (updateError) throw updateError;

      // Handle specific actor profile details
      if (selectedRole === "actor") {
        if (actorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actorEmail)) {
          throw new Error("Please enter a valid email address.");
        }

        const gender = genderSelected === "specify" ? customGender.trim() : genderSelected;
        const skinTone = skinToneSelected === "specify" ? customSkinTone.trim() : skinToneSelected;

        const { error: actorError } = await supabase
          .from("actor_profiles")
          .upsert({
            user_id: user.id,
            name: fullName.trim(),
            photo_url: actorPhotoUrl || null,
            dob: actorDob || null,
            gender: gender || null,
            location: actorLocation.trim() || null,
            email: actorEmail.trim().toLowerCase() || null,
            experience_years: parseInt(actorExperience) || 0,
            actor_type: actorType,
            skills: actorSkills ? actorSkills.split(",").map(s => s.trim()).filter(Boolean) : [],
            languages: actorLanguages ? actorLanguages.split(",").map(l => l.trim()).filter(Boolean) : [],
            availability_status: availabilityStatus,
            photos: actorPhotos,
            showreel_url: showreelUrl || null,
            previous_work_links: previousWorkLinks,
            height: actorHeight.trim() || null,
            weight: actorWeight.trim() || null,
            skin_tone: skinTone || null,
            social_links: {
              instagram: instagramLink.trim(),
              twitter: twitterLink.trim(),
              imdb: imdbLink.trim(),
            },
            awards: actorAwards ? actorAwards.split(",").map(a => a.trim()).filter(Boolean) : [],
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

  return (
    <div className="flex-grow w-full max-w-container-max mx-auto relative z-10 py-32 px-margin-mobile md:px-margin-desktop">
      {isProfileSetupRequired ? (
        /* Create Profile Onboarding View */
        <div className="max-w-3xl mx-auto bg-surface-container/60 backdrop-blur-2xl border border-white/10 rounded-xl p-8 md:p-10 shadow-2xl relative animate-fade-in">
          <div className="mb-8">
            <h1 className="font-headline-md text-headline-md text-primary mb-2">Set Up Your Creator Workspace</h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Initialize your creative workspace and profile parameters to unlock your dashboard.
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

          <form className="space-y-8" onSubmit={handleSaveProfile}>
            {/* Core Basic Settings */}
            <div className="bg-surface-container-high/40 p-6 rounded-xl border border-white/5 space-y-6">
              <h2 className="font-label-caps text-label-caps text-primary border-b border-white/5 pb-2">Core Settings</h2>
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
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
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
            </div>

            {/* Role-Specific Forms */}
            {selectedRole === "actor" ? (
              /* DETAILED ACTOR PROFILE FORM */
              <div className="space-y-6">
                {/* Tabbed Navigation */}
                <div className="flex border-b border-white/10 gap-1 overflow-x-auto pb-1 scrollbar-thin">
                  {(["basic", "professional", "physical", "portfolio", "socials"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`px-4 py-2 font-label-caps text-label-caps whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                        activeTab === tab
                          ? "border-primary text-primary font-bold"
                          : "border-transparent text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {/* Tab 1: Basic Info */}
                {activeTab === "basic" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Age / DOB</label>
                        <input
                          type="date"
                          value={actorDob}
                          onChange={(e) => setActorDob(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Gender</label>
                        <select
                          value={genderSelected}
                          onChange={(e) => setGenderSelected(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                          disabled={saving}
                        >
                          <option value="male" className="bg-surface-container">Male</option>
                          <option value="female" className="bg-surface-container">Female</option>
                          <option value="trans" className="bg-surface-container">Transgender</option>
                          <option value="others" className="bg-surface-container">Others</option>
                          <option value="specify" className="bg-surface-container">Specify...</option>
                        </select>
                        {genderSelected === "specify" && (
                          <input
                            type="text"
                            value={customGender}
                            onChange={(e) => setCustomGender(e.target.value)}
                            placeholder="Enter gender"
                            className="mt-2 w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                            required
                            disabled={saving}
                          />
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Location</label>
                        <input
                          type="text"
                          value={actorLocation}
                          onChange={(e) => setActorLocation(e.target.value)}
                          placeholder="e.g. Mumbai, India"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Contact Email</label>
                        <input
                          type="email"
                          value={actorEmail}
                          onChange={(e) => setActorEmail(e.target.value)}
                          placeholder="actor@example.com"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 2: Professional Info */}
                {activeTab === "professional" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Experience (Years)</label>
                        <input
                          type="number"
                          value={actorExperience}
                          onChange={(e) => setActorExperience(e.target.value)}
                          min="0"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Actor Type</label>
                        <select
                          value={actorType}
                          onChange={(e) => setActorType(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                          disabled={saving}
                        >
                          <option value="Film" className="bg-surface-container">Film</option>
                          <option value="TV" className="bg-surface-container">TV</option>
                          <option value="Web" className="bg-surface-container">Web</option>
                          <option value="Theatre / Stage" className="bg-surface-container">Theatre / Stage</option>
                        </select>
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Skills / Acting Style (Comma separated)</label>
                        <input
                          type="text"
                          value={actorSkills}
                          onChange={(e) => setActorSkills(e.target.value)}
                          placeholder="e.g. Method Acting, Classical, Improvisation, Mime"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Languages (Comma separated)</label>
                        <input
                          type="text"
                          value={actorLanguages}
                          onChange={(e) => setActorLanguages(e.target.value)}
                          placeholder="e.g. English, Hindi, Spanish"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Availability Status</label>
                        <select
                          value={availabilityStatus}
                          onChange={(e) => setAvailabilityStatus(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                          disabled={saving}
                        >
                          <option value="available" className="bg-surface-container">Available</option>
                          <option value="busy" className="bg-surface-container">On Project</option>
                          <option value="unavailable" className="bg-surface-container">Unavailable</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 3: Physical Specs */}
                {activeTab === "physical" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Height (e.g. 5'11")</label>
                        <input
                          type="text"
                          value={actorHeight}
                          onChange={(e) => setActorHeight(e.target.value)}
                          placeholder="e.g. 5ft 10in or 178cm"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Weight (e.g. 70kg)</label>
                        <input
                          type="text"
                          value={actorWeight}
                          onChange={(e) => setActorWeight(e.target.value)}
                          placeholder="e.g. 68kg or 150lbs"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Skin Tone</label>
                        <select
                          value={skinToneSelected}
                          onChange={(e) => setSkinToneSelected(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                          disabled={saving}
                        >
                          <option value="fair" className="bg-surface-container">Fair</option>
                          <option value="medium" className="bg-surface-container">Medium</option>
                          <option value="olive" className="bg-surface-container">Olive</option>
                          <option value="brown" className="bg-surface-container">Brown</option>
                          <option value="dark" className="bg-surface-container">Dark</option>
                          <option value="specify" className="bg-surface-container">Specify...</option>
                        </select>
                        {skinToneSelected === "specify" && (
                          <input
                            type="text"
                            value={customSkinTone}
                            onChange={(e) => setCustomSkinTone(e.target.value)}
                            placeholder="Enter skin tone description"
                            className="mt-2 w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                            required
                            disabled={saving}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab 4: Portfolio (Subscription Gated) */}
                {activeTab === "portfolio" && (
                  <div className="relative p-8 rounded-xl border border-white/5 bg-[#1C1F26]/40 min-h-[300px] flex flex-col items-center justify-center animate-fade-in">
                    {!isSubscribed ? (
                      /* LOCKED STATE OVERLAY CARD */
                      <div className="text-center max-w-md mx-auto space-y-6 py-8">
                        <div className="w-16 h-16 rounded-full border border-primary/30 flex items-center justify-center bg-primary/5 text-primary mx-auto shadow-lg">
                          <span className="material-symbols-outlined text-[32px]">lock</span>
                        </div>
                        <div>
                          <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2 font-bold">Portfolio Media Gated</h3>
                          <p className="font-body-md text-body-md text-on-surface-variant/80">
                            High-res photo uploads, showreel video integration, and custom previous work links are exclusive to premium members.
                          </p>
                        </div>
                        <Link
                          href="/membership"
                          className="inline-flex bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-button-text px-8 py-3 rounded-lg active:scale-95 transition-all font-bold"
                        >
                          Upgrade Membership
                        </Link>
                      </div>
                    ) : (
                      /* ACTIVE PORTFOLIO FORM FOR PAID SUBSCRIBERS */
                      <div className="w-full space-y-8 text-left">
                        {/* Profile Avatar Upload */}
                        <div className="space-y-3">
                          <label className="font-label-caps text-label-caps text-on-surface-variant block">Profile Photo (Pro)</label>
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-full overflow-hidden bg-surface border border-white/10 flex items-center justify-center">
                              {actorPhotoUrl ? (
                                <img src={actorPhotoUrl} alt="Avatar Preview" className="w-full h-full object-cover" />
                              ) : (
                                <span className="material-symbols-outlined text-[32px] text-on-surface-variant">person</span>
                              )}
                            </div>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleProfilePhotoChange}
                              className="hidden"
                              id="profilePhotoInput"
                            />
                            <label
                              htmlFor="profilePhotoInput"
                              className="px-4 py-2 border border-primary/50 text-primary rounded-lg text-xs font-button-text cursor-pointer hover:bg-primary/5 active:scale-95 transition-all"
                            >
                              Choose Photo
                            </label>
                          </div>
                        </div>

                        {/* Multiple Photos Grid */}
                        <div className="space-y-3">
                          <label className="font-label-caps text-label-caps text-on-surface-variant block">Portfolio Gallery Photos (Pro)</label>
                          <div className="grid grid-cols-4 md:grid-cols-6 gap-3">
                            {actorPhotos.map((url, i) => (
                              <div key={i} className="aspect-square rounded-lg overflow-hidden border border-white/10 bg-surface relative group">
                                <img src={url} alt="Gallery Photo" className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() => setActorPhotos(prev => prev.filter((_, idx) => idx !== i))}
                                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-error"
                                >
                                  <span className="material-symbols-outlined">delete</span>
                                </button>
                              </div>
                            ))}
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={handleMultiplePhotosChange}
                              className="hidden"
                              id="multiplePhotosInput"
                            />
                            <label
                              htmlFor="multiplePhotosInput"
                              className="aspect-square rounded-lg border-2 border-dashed border-white/10 hover:border-primary/50 flex flex-col items-center justify-center cursor-pointer bg-surface transition-colors"
                            >
                              <span className="material-symbols-outlined text-on-surface-variant text-[24px]">add</span>
                              <span className="text-[10px] text-on-surface-variant mt-1 font-label-caps">Add</span>
                            </label>
                          </div>
                        </div>

                        {/* Showreel */}
                        <div className="space-y-1.5">
                          <label className="font-label-caps text-label-caps text-on-surface-variant block">Showreel Video Link (YouTube/Vimeo/Drive)</label>
                          <input
                            type="url"
                            value={showreelUrl}
                            onChange={(e) => setShowreelUrl(e.target.value)}
                            placeholder="https://youtube.com/watch?v=..."
                            className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          />
                        </div>

                        {/* Previous Work Links */}
                        <div className="space-y-3">
                          <label className="font-label-caps text-label-caps text-on-surface-variant block">Previous Work Links (URLs)</label>
                          <div className="flex gap-2">
                            <input
                              type="url"
                              value={singleWorkLink}
                              onChange={(e) => setSingleWorkLink(e.target.value)}
                              placeholder="https://imdb.com/title/... or portfolio link"
                              className="flex-1 bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (singleWorkLink.trim()) {
                                  setPreviousWorkLinks(prev => [...prev, singleWorkLink.trim()]);
                                  setSingleWorkLink("");
                                }
                              }}
                              className="px-4 bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-button-text font-bold rounded-lg transition-colors cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                          {previousWorkLinks.length > 0 && (
                            <ul className="space-y-2 mt-2">
                              {previousWorkLinks.map((link, idx) => (
                                <li key={idx} className="flex justify-between items-center bg-surface border border-white/5 px-3 py-2 rounded-lg text-sm text-on-surface-variant">
                                  <span className="truncate max-w-lg">{link}</span>
                                  <button
                                    type="button"
                                    onClick={() => setPreviousWorkLinks(prev => prev.filter((_, i) => i !== idx))}
                                    className="text-error hover:text-red-400 font-bold"
                                  >
                                    Remove
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 5: Socials & Awards */}
                {activeTab === "socials" && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Instagram URL</label>
                        <input
                          type="url"
                          value={instagramLink}
                          onChange={(e) => setInstagramLink(e.target.value)}
                          placeholder="https://instagram.com/..."
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Twitter URL</label>
                        <input
                          type="url"
                          value={twitterLink}
                          onChange={(e) => setTwitterLink(e.target.value)}
                          placeholder="https://twitter.com/..."
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">IMDb URL</label>
                        <input
                          type="url"
                          value={imdbLink}
                          onChange={(e) => setImdbLink(e.target.value)}
                          placeholder="https://imdb.com/name/..."
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          disabled={saving}
                        />
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Awards / Achievements (Comma separated)</label>
                        <textarea
                          value={actorAwards}
                          onChange={(e) => setActorAwards(e.target.value)}
                          placeholder="e.g. Best Actor Nominee 2025, Sundance Selection"
                          className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[80px]"
                          disabled={saving}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* NON-ACTOR STANDARD INITIALIZATION FORM */
              <div className="space-y-6 animate-fade-in">
                <div className="space-y-1.5">
                  <label className="font-label-caps text-label-caps text-on-surface-variant block">Project / Venture Name</label>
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
              className="w-full bg-primary text-[#0F1115] font-button-text text-button-text py-3.5 rounded-lg hover:bg-primary-container transition-colors duration-200 active:scale-[0.98] disabled:opacity-50 font-bold"
              type="submit"
              disabled={saving}
            >
              {saving ? "Initializing..." : "Initialize Creator Workspace"}
            </button>
          </form>
        </div>
      ) : (
        /* Full Dashboard View */
        <div className="space-y-8 animate-fade-in">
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
              
              <div className="flex-1 flex flex-col justify-end mt-4">
                <div className="relative w-full h-24 flex items-end">
                  <div className="absolute left-0 top-0 bottom-0 flex flex-col justify-between text-on-surface-variant text-[10px] font-label-caps text-left pointer-events-none z-10">
                    <span>$1K</span>
                    <span>$500</span>
                    <span>$0</span>
                  </div>
                  
                  <div className="flex-grow h-full ml-10 relative">
                    <div className="absolute inset-x-0 top-0 border-t border-white/[0.05] border-dashed"></div>
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-white/[0.05] border-dashed"></div>
                    <div className="absolute inset-x-0 bottom-0 border-t border-white/[0.05] border-dashed"></div>
                    
                    <div className="absolute inset-x-0 bottom-0 h-[2px] flex items-center justify-between px-2">
                      <div className="w-full h-full bg-primary relative">
                        <div className="absolute left-[5%] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                        <div className="absolute left-[50%] -translate-x-1/2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                        <div className="absolute right-[5%] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-primary border-2 border-[#1C1F26] shadow-[0_0_8px_rgba(242,202,80,0.5)]"></div>
                      </div>
                    </div>
                  </div>
                </div>
                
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
                          <td>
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
        </div>
      )}
    </div>
  );
}
