"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

export default function PortfolioPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [actorProfile, setActorProfile] = useState<any>(null);

  // Edit Modal States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Actor Form States (for edit modal)
  const [actorDob, setActorDob] = useState("");
  const [genderSelected, setGenderSelected] = useState("male");
  const [customGender, setCustomGender] = useState("");
  const [actorLocation, setActorLocation] = useState("");
  const [actorEmail, setActorEmail] = useState("");
  const [actorExperience, setActorExperience] = useState("0");
  const [actorType, setActorType] = useState("Film");
  const [actorSkills, setActorSkills] = useState("");
  const [actorLanguages, setActorLanguages] = useState("");
  const [availabilityStatus, setAvailabilityStatus] = useState("available");
  const [actorHeight, setActorHeight] = useState("");
  const [actorWeight, setActorWeight] = useState("");
  const [skinToneSelected, setSkinToneSelected] = useState("medium");
  const [customSkinTone, setCustomSkinTone] = useState("");
  
  // Gated states
  const [actorPhotoUrl, setActorPhotoUrl] = useState("");
  const [actorPhotos, setActorPhotos] = useState<string[]>([]);
  const [showreelUrl, setShowreelUrl] = useState("");
  const [previousWorkLinks, setPreviousWorkLinks] = useState<string[]>([]);
  const [singleWorkLink, setSingleWorkLink] = useState("");

  // Socials
  const [instagramLink, setInstagramLink] = useState("");
  const [twitterLink, setTwitterLink] = useState("");
  const [imdbLink, setImdbLink] = useState("");
  const [actorAwards, setActorAwards] = useState("");

  // Active edit tab
  const [activeTab, setActiveTab] = useState<"basic" | "professional" | "physical" | "portfolio" | "socials">("basic");

  const isSubscribed = profile?.is_subscribed || false;

  const fetchProfileData = async (userId: string) => {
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

        // Fetch actor details
        const { data: actorData, error: actorError } = await supabase
          .from("actor_profiles")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();

        if (actorError) throw actorError;
        setActorProfile(actorData);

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
    } catch (err: any) {
      console.error("Error fetching portfolio details:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/creator/portfolio");
        return;
      }
      setUser(session.user);
      fetchProfileData(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.push("/login?redirectTo=/creator/portfolio");
        return;
      }
      setUser(session.user);
      fetchProfileData(session.user.id);
    });

    return () => subscription.unsubscribe();
  }, [router]);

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

  const handleSaveActorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      if (!fullName.trim()) throw new Error("Full Name is required.");

      // 1. Update profiles table
      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          bio: bio.trim(),
        })
        .eq("id", user.id);

      if (profileUpdateError) throw profileUpdateError;

      // 2. Upsert actor_profiles table
      if (actorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actorEmail)) {
        throw new Error("Please enter a valid email address.");
      }

      const gender = genderSelected === "specify" ? customGender.trim() : genderSelected;
      const skinTone = skinToneSelected === "specify" ? customSkinTone.trim() : skinToneSelected;

      const { error: actorUpsertError } = await supabase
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

      if (actorUpsertError) throw actorUpsertError;

      setSuccess("Profile details updated successfully!");
      await fetchProfileData(user.id);
      setTimeout(() => setIsEditModalOpen(false), 800);
    } catch (err: any) {
      setError(err.message || "Failed to update profile.");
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

  // Load photos or fall back to mock photos
  const hasUploadedPhotos = isSubscribed && actorPhotos && actorPhotos.length > 0;
  const galleryItems = hasUploadedPhotos
    ? actorPhotos.map((url, i) => ({
        title: `Portfolio Still #${i + 1}`,
        role: actorProfile?.actor_type || "Actor / Actress",
        status: "Public",
        image: url,
      }))
    : [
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

  const handleAddPhotosClick = () => {
    if (!isSubscribed) {
      router.push("/membership");
    } else {
      setIsEditModalOpen(true);
      setActiveTab("portfolio");
    }
  };

  return (
    <>
      {/* Page Header */}
      <header className="flex justify-between items-end border-b border-white/10 pb-6">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2 tracking-widest">TALENT IDENTITY</p>
          <h2 className="font-headline-md text-headline-md text-on-surface">Portfolio Workspace</h2>
          <p className="text-sm text-on-surface-variant/80 mt-1">
            Manage your assets, profile, and public visibility.
          </p>
        </div>
        <div className="flex gap-4">
          <Link
            href="/talent/1"
            className="bg-transparent border border-white/10 text-on-surface-variant hover:text-on-surface hover:border-white/20 font-button-text text-button-text py-2 px-5 rounded-lg transition-all duration-200 flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">visibility</span>
            Preview Profile
          </Link>
          <button
            onClick={() => {
              setFullName(profile?.full_name || "");
              setBio(profile?.bio || "");
              setIsEditModalOpen(true);
            }}
            className="bg-transparent border border-primary/40 text-primary hover:bg-primary/5 hover:border-primary font-button-text text-button-text py-2 px-5 rounded-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">edit</span>
            Edit Profile
          </button>
        </div>
      </header>

      {/* Top Section Grid: Upload & Settings Overview */}
      <div className="grid grid-cols-12 gap-gutter">
        {/* 1. Media Upload Zone */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-headline-sm text-headline-sm text-on-surface text-[20px] font-bold">ASSET INGESTION</h3>
            <span className="font-label-caps text-label-caps text-on-surface-variant bg-surface-container py-1 px-3 rounded-full border border-white/5 flex items-center gap-1.5">
              Max 50MB / File
              <span className="material-symbols-outlined text-[14px]">info</span>
            </span>
          </div>
          <div
            onClick={handleAddPhotosClick}
            className="relative group bg-[#111216]/60 backdrop-blur-md border border-dashed border-white/10 hover:border-primary/30 rounded-xl p-10 flex flex-col items-center justify-center transition-all duration-300 cursor-pointer overflow-hidden min-h-[320px]"
          >
            <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
            <div className="w-16 h-16 rounded-full border border-primary/40 flex items-center justify-center mb-6 group-hover:scale-105 transition-transform duration-300 bg-primary/5 text-primary shadow-lg shadow-black/45">
              <span className="material-symbols-outlined text-[32px]">
                {isSubscribed ? "cloud_upload" : "lock"}
              </span>
            </div>
            <p className="font-body-lg text-body-lg text-on-surface text-center mb-2 font-bold">
              {isSubscribed ? "Drag & drop high-res portfolio stills" : "Upgrade to unlock high-res media storage"}
            </p>
            <p className="font-body-md text-body-md text-on-surface-variant/80 text-center mb-8 max-w-md">
              Supported formats: .mp4, .mov, .jpg, .png, .pdf
              <span className="block mt-1 text-xs text-on-surface-variant/60">
                {isSubscribed ? "Assets are stored securely in Supabase." : "Premium membership unlocks the uploads pipeline."}
              </span>
            </p>
            <button className="bg-transparent border border-primary/40 hover:border-primary text-primary hover:bg-primary/5 font-button-text text-button-text py-2 px-6 rounded-lg transition-colors z-10 flex items-center gap-2">
              <span className="material-symbols-outlined">{isSubscribed ? "folder_open" : "lock"}</span>
              {isSubscribed ? "Browse Local Files" : "Join Premium"}
            </button>
          </div>
        </section>

        {/* Profile Settings Overview */}
        <section className="col-span-12 lg:col-span-4 flex flex-col gap-4">
          <h3 className="font-headline-sm text-headline-sm text-on-surface text-[20px] font-bold">PROFILE OVERVIEW</h3>
          <div className="bg-[#1C1F26]/80 backdrop-blur-xl border border-white/5 rounded-xl p-6 flex flex-col h-full gap-6">
            <div className="flex items-center gap-4 border-b border-white/5 pb-6">
              <div className="relative">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-primary p-0.5 shadow-lg">
                  <div className="w-full h-full rounded-full overflow-hidden bg-surface-container">
                    {actorProfile?.photo_url ? (
                      <img src={actorProfile.photo_url} alt="Profile Photo" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-surface-container flex items-center justify-center text-on-surface-variant">
                        <span className="material-symbols-outlined text-[32px]">person</span>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setFullName(profile?.full_name || "");
                    setBio(profile?.bio || "");
                    setIsEditModalOpen(true);
                  }}
                  className="absolute bottom-0 right-0 w-6 h-6 bg-surface-container-high rounded-full border border-white/10 flex items-center justify-center hover:bg-surface-bright transition-colors cursor-pointer shadow-md"
                >
                  <span className="material-symbols-outlined text-[14px] text-on-surface">edit</span>
                </button>
              </div>
              <div>
                <h4 className="font-headline-md text-[18px] leading-tight text-on-surface font-bold flex items-center gap-1.5">
                  {actorProfile?.name || profile?.full_name}
                  {isSubscribed && (
                    <span className="material-symbols-outlined text-primary text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      verified
                    </span>
                  )}
                </h4>
                <p className="font-body-md text-body-md text-on-surface-variant text-[14px] capitalize">
                  {actorProfile?.actor_type || profile?.role || "Actor / Actress"}
                </p>
              </div>
            </div>
            
            {/* Skills */}
            <div className="flex flex-col gap-3">
              <p className="font-label-caps text-label-caps text-on-surface-variant">Acting Styles & Skills</p>
              <div className="flex flex-wrap gap-2">
                {actorProfile?.skills && actorProfile.skills.length > 0 ? (
                  actorProfile.skills.map((skill: string, i: number) => (
                    <span key={i} className="bg-primary/10 text-primary border border-primary/20 px-3 py-1 rounded font-label-caps text-[10px] uppercase">
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-on-surface-variant/60">No skills added yet.</span>
                )}
              </div>
            </div>

            {/* Representation & Physical Info */}
            <div className="mt-auto bg-surface-container-low rounded-lg p-4 border border-white/5 flex flex-col gap-2.5">
              <div className="flex justify-between items-center">
                <p className="font-label-caps text-label-caps text-on-surface-variant">Talent Identity</p>
                <button
                  onClick={() => {
                    setFullName(profile?.full_name || "");
                    setBio(profile?.bio || "");
                    setIsEditModalOpen(true);
                  }}
                  className="text-primary hover:underline font-label-caps text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  Edit <span className="material-symbols-outlined text-[12px]">edit</span>
                </button>
              </div>
              <p className="font-body-md text-body-md text-on-surface text-[13px] flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-primary">location_on</span>
                {actorProfile?.location || "Not specified"}
              </p>
              <p className="font-body-md text-body-md text-on-surface text-[13px] flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-primary">height</span>
                Height: {actorProfile?.height || "Not specified"}
              </p>
              <p className="font-body-md text-body-md text-on-surface text-[13px] flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-primary">weight</span>
                Weight: {actorProfile?.weight || "Not specified"}
              </p>
              <p className="font-body-md text-body-md text-on-surface text-[13px] flex items-center gap-2 capitalize">
                <span className="material-symbols-outlined text-[16px] text-primary">palette</span>
                Skin Tone: {actorProfile?.skin_tone || "Not specified"}
              </p>

              <button
                onClick={() => {
                  setFullName(profile?.full_name || "");
                  setBio(profile?.bio || "");
                  setIsEditModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-primary/40 hover:border-primary text-primary hover:bg-primary/5 transition-all duration-300 flex items-center justify-center gap-2 font-button-text text-xs mt-2"
              >
                View Full Details
                <span className="material-symbols-outlined text-xs">arrow_outward</span>
              </button>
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
              {("isReel" in item && item.isReel) && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <div className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined text-white text-[24px] ml-1">play_arrow</span>
                  </div>
                </div>
              )}
              <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm border border-white/10 px-2.5 py-1 rounded-full font-label-caps text-[10px] text-white flex items-center gap-1.5 z-20">
                <span
                  className="material-symbols-outlined text-primary text-[12px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {item.status === "Public" ? "public" : "lock"}
                </span>{" "}
                {item.status}
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1115]/90 via-[#0F1115]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 z-20">
                <p className="font-button-text text-button-text text-white mb-1 truncate">{item.title}</p>
                <p className="font-body-md text-[12px] text-on-surface-variant mb-4">{item.role}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (!isSubscribed) {
                        router.push("/membership");
                      } else {
                        setFullName(profile?.full_name || "");
                        setBio(profile?.bio || "");
                        setIsEditModalOpen(true);
                        setActiveTab("portfolio");
                      }
                    }}
                    className="flex-1 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-white font-button-text text-[12px] py-1.5 rounded transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">edit</span> Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (hasUploadedPhotos) {
                        const updatedPhotos = actorPhotos.filter((_, i) => i !== idx);
                        setActorPhotos(updatedPhotos);
                        await supabase.from("actor_profiles").update({
                          photos: updatedPhotos
                        }).eq("user_id", user.id);
                      }
                    }}
                    className="w-8 h-8 flex items-center justify-center bg-error-container/20 hover:bg-error-container/50 border border-error/20 text-error rounded transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Add New Placeholder */}
          <div
            onClick={handleAddPhotosClick}
            className="rounded-xl border-2 border-dashed border-white/10 hover:border-primary/50 bg-surface-container/20 flex flex-col items-center justify-center aspect-[4/5] cursor-pointer transition-colors group"
          >
            <div className="w-12 h-12 rounded-full bg-surface-container border border-white/5 flex items-center justify-center mb-3 group-hover:bg-primary/10 transition-colors">
              <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors text-[24px]">
                {isSubscribed ? "add" : "lock"}
              </span>
            </div>
            <p className="font-button-text text-button-text text-on-surface-variant group-hover:text-on-surface transition-colors">
              {isSubscribed ? "Add to Gallery" : "Unlock Gallery"}
            </p>
          </div>
        </div>
      </section>

      {/* EDIT MODAL DIALOG */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in text-left">
          <div className="relative bg-[#181a1f] border border-white/10 rounded-xl w-full max-w-3xl shadow-2xl p-6 md:p-8 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-white/5 pb-4 mb-6">
              <div>
                <h3 className="font-headline-md text-headline-md text-primary font-bold">Edit Actor Profile</h3>
                <p className="text-xs text-on-surface-variant">Update your talent parameters, media, and representation details.</p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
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

            <form onSubmit={handleSaveActorProfile} className="space-y-6">
              {/* Core Name */}
              <div className="space-y-1.5">
                <label className="font-label-caps text-label-caps text-on-surface-variant block">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                  required
                />
              </div>

              {/* Tab Navigation inside Modal */}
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

              {/* Basic Tab */}
              {activeTab === "basic" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Age / DOB</label>
                    <input
                      type="date"
                      value={actorDob}
                      onChange={(e) => setActorDob(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Gender</label>
                    <select
                      value={genderSelected}
                      onChange={(e) => setGenderSelected(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                    >
                      <option value="male" className="bg-surface-container text-on-surface">Male</option>
                      <option value="female" className="bg-surface-container text-on-surface">Female</option>
                      <option value="trans" className="bg-surface-container text-on-surface">Transgender</option>
                      <option value="others" className="bg-surface-container text-on-surface">Others</option>
                      <option value="specify" className="bg-surface-container text-on-surface">Specify...</option>
                    </select>
                    {genderSelected === "specify" && (
                      <input
                        type="text"
                        value={customGender}
                        onChange={(e) => setCustomGender(e.target.value)}
                        placeholder="Enter gender"
                        className="mt-2 w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                        required
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Location</label>
                    <input
                      type="text"
                      value={actorLocation}
                      onChange={(e) => setActorLocation(e.target.value)}
                      placeholder="e.g. Los Angeles, CA"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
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
                    />
                  </div>
                </div>
              )}

              {/* Professional Tab */}
              {activeTab === "professional" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Experience (Years)</label>
                    <input
                      type="number"
                      value={actorExperience}
                      onChange={(e) => setActorExperience(e.target.value)}
                      min="0"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Actor Type</label>
                    <select
                      value={actorType}
                      onChange={(e) => setActorType(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                    >
                      <option value="Film" className="bg-surface-container text-on-surface">Film</option>
                      <option value="TV" className="bg-surface-container text-on-surface">TV</option>
                      <option value="Web" className="bg-surface-container text-on-surface">Web</option>
                      <option value="Theatre / Stage" className="bg-surface-container text-on-surface">Theatre / Stage</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Skills / Acting Styles (Comma separated)</label>
                    <input
                      type="text"
                      value={actorSkills}
                      onChange={(e) => setActorSkills(e.target.value)}
                      placeholder="e.g. Method Acting, Classical, Improvisation"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Languages (Comma separated)</label>
                    <input
                      type="text"
                      value={actorLanguages}
                      onChange={(e) => setActorLanguages(e.target.value)}
                      placeholder="e.g. English, French"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Availability Status</label>
                    <select
                      value={availabilityStatus}
                      onChange={(e) => setAvailabilityStatus(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                    >
                      <option value="available" className="bg-surface-container text-on-surface">Available</option>
                      <option value="busy" className="bg-surface-container text-on-surface">On Project</option>
                      <option value="unavailable" className="bg-surface-container text-on-surface">Unavailable</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Physical Tab */}
              {activeTab === "physical" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Height (e.g. 5'11")</label>
                    <input
                      type="text"
                      value={actorHeight}
                      onChange={(e) => setActorHeight(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Weight (e.g. 70kg)</label>
                    <input
                      type="text"
                      value={actorWeight}
                      onChange={(e) => setActorWeight(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Skin Tone</label>
                    <select
                      value={skinToneSelected}
                      onChange={(e) => setSkinToneSelected(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                    >
                      <option value="fair" className="bg-surface-container text-on-surface">Fair</option>
                      <option value="medium" className="bg-surface-container text-on-surface">Medium</option>
                      <option value="olive" className="bg-surface-container text-on-surface">Olive</option>
                      <option value="brown" className="bg-surface-container text-on-surface">Brown</option>
                      <option value="dark" className="bg-surface-container text-on-surface">Dark</option>
                      <option value="specify" className="bg-surface-container text-on-surface">Specify...</option>
                    </select>
                    {skinToneSelected === "specify" && (
                      <input
                        type="text"
                        value={customSkinTone}
                        onChange={(e) => setCustomSkinTone(e.target.value)}
                        placeholder="Enter skin tone description"
                        className="mt-2 w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                        required
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Portfolio Tab */}
              {activeTab === "portfolio" && (
                <div className="relative p-6 rounded-xl border border-white/5 bg-surface-container-low min-h-[250px] flex flex-col items-center justify-center animate-fade-in">
                  {!isSubscribed ? (
                    <div className="text-center max-w-md mx-auto space-y-4">
                      <span className="material-symbols-outlined text-4xl text-primary block">lock</span>
                      <h4 className="font-bold text-on-surface text-base">Premium Portfolio Gated</h4>
                      <p className="text-xs text-on-surface-variant/80">
                        Uploading profile photos, multiple portfolio photos, setting showreels and previous work links are pro features.
                      </p>
                      <Link
                        href="/membership"
                        className="inline-block bg-primary text-[#0F1115] font-button-text text-button-text font-bold px-6 py-2.5 rounded-lg hover:bg-primary-container transition-colors"
                      >
                        Unlock Premium
                      </Link>
                    </div>
                  ) : (
                    <div className="w-full space-y-6 text-left">
                      {/* Avatar upload */}
                      <div className="space-y-3">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Profile Photo (Pro)</label>
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full overflow-hidden bg-surface border border-white/10 flex items-center justify-center">
                            {actorPhotoUrl ? (
                              <img src={actorPhotoUrl} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                              <span className="material-symbols-outlined text-on-surface-variant">person</span>
                            )}
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProfilePhotoChange}
                            className="hidden"
                            id="modalProfilePhotoInput"
                          />
                          <label
                            htmlFor="modalProfilePhotoInput"
                            className="px-3 py-1.5 border border-primary/50 text-primary rounded-lg text-xs font-button-text cursor-pointer hover:bg-primary/5"
                          >
                            Upload Photo
                          </label>
                        </div>
                      </div>

                      {/* Portfolio photos */}
                      <div className="space-y-3">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Portfolio Gallery (Pro)</label>
                        <div className="grid grid-cols-5 gap-3">
                          {actorPhotos.map((url, i) => (
                            <div key={i} className="aspect-square rounded-lg overflow-hidden border border-white/10 bg-surface relative group">
                              <img src={url} alt="Gallery Still" className="w-full h-full object-cover" />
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
                            id="modalMultiplePhotosInput"
                          />
                          <label
                            htmlFor="modalMultiplePhotosInput"
                            className="aspect-square rounded-lg border-2 border-dashed border-white/10 hover:border-primary/50 flex items-center justify-center cursor-pointer bg-surface"
                          >
                            <span className="material-symbols-outlined text-on-surface-variant">add</span>
                          </label>
                        </div>
                      </div>

                      {/* Showreel */}
                      <div className="space-y-1.5">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Showreel Video Link (Pro)</label>
                        <input
                          type="url"
                          value={showreelUrl}
                          onChange={(e) => setShowreelUrl(e.target.value)}
                          placeholder="https://youtube.com/watch?v=..."
                          className="w-full bg-surface border border-white/10 rounded-lg py-2 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                        />
                      </div>

                      {/* Work links */}
                      <div className="space-y-3">
                        <label className="font-label-caps text-label-caps text-on-surface-variant block">Previous Work Links (Pro)</label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={singleWorkLink}
                            onChange={(e) => setSingleWorkLink(e.target.value)}
                            placeholder="https://imdb.com/title/..."
                            className="flex-1 bg-surface border border-white/10 rounded-lg py-2 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (singleWorkLink.trim()) {
                                setPreviousWorkLinks(prev => [...prev, singleWorkLink.trim()]);
                                setSingleWorkLink("");
                              }
                            }}
                            className="px-4 bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-button-text font-bold rounded-lg cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                        {previousWorkLinks.length > 0 && (
                          <ul className="space-y-2 mt-2">
                            {previousWorkLinks.map((link, idx) => (
                              <li key={idx} className="flex justify-between items-center bg-surface border border-white/5 px-3 py-1.5 rounded-lg text-xs text-on-surface-variant">
                                <span className="truncate max-w-md">{link}</span>
                                <button
                                  type="button"
                                  onClick={() => setPreviousWorkLinks(prev => prev.filter((_, i) => i !== idx))}
                                  className="text-error font-bold"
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

              {/* Socials Tab */}
              {activeTab === "socials" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Instagram URL</label>
                    <input
                      type="url"
                      value={instagramLink}
                      onChange={(e) => setInstagramLink(e.target.value)}
                      placeholder="https://instagram.com/..."
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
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
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Awards & Achievements (Comma separated)</label>
                    <textarea
                      value={actorAwards}
                      onChange={(e) => setActorAwards(e.target.value)}
                      placeholder="e.g. Sundance Winner, Best Lead"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[80px]"
                    />
                  </div>
                </div>
              )}

              {/* Modal Footer Actions */}
              <div className="flex justify-end gap-3 border-t border-white/5 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-6 py-2.5 border border-white/10 rounded-lg text-on-surface-variant hover:text-on-surface transition-all cursor-pointer text-sm font-button-text"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-primary text-[#0F1115] rounded-lg font-bold hover:bg-primary-container transition-all cursor-pointer text-sm font-button-text"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
