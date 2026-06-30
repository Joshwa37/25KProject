"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

type ModalType = "header" | "skills" | "physical" | "media" | "work" | "socials" | "deployment" | null;

export default function PortfolioPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [actorProfile, setActorProfile] = useState<any>(null);

  // Active modal track
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // --- FORM FIELDS STATE (Modularly bound) ---
  // Header Info
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [actorLocation, setActorLocation] = useState("");
  const [actorDob, setActorDob] = useState("");
  const [actorAge, setActorAge] = useState(25);
  const [genderSelected, setGenderSelected] = useState("male");
  const [customGender, setCustomGender] = useState("");
  const [actorEmail, setActorEmail] = useState("");

  // Skills & Languages
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [customLanguage, setCustomLanguage] = useState("");
  const [actorExperience, setActorExperience] = useState("0");
  const [actorType, setActorType] = useState("Film");
  const [availabilityStatus, setAvailabilityStatus] = useState("available");

  // Physical Stats
  const [actorHeight, setActorHeight] = useState(""); // Only numeric CM
  const [actorWeight, setActorWeight] = useState("");
  const [skinToneSelected, setSkinToneSelected] = useState("medium");
  const [customSkinTone, setCustomSkinTone] = useState("");

  // Media
  const [actorPhotoUrl, setActorPhotoUrl] = useState("");
  const [titleCardUrl, setTitleCardUrl] = useState("");
  const [actorPhotos, setActorPhotos] = useState<string[]>([]);
  const [showreelUrl, setShowreelUrl] = useState("");

  // Previous Work
  const [previousWorkLinks, setPreviousWorkLinks] = useState<string[]>([]);
  const [singleWorkLink, setSingleWorkLink] = useState("");

  // Socials, Awards & Deployment
  const [instagramLink, setInstagramLink] = useState("");
  const [twitterLink, setTwitterLink] = useState("");
  const [imdbLink, setImdbLink] = useState("");
  const [actorAwards, setActorAwards] = useState<string[]>([]);
  const [singleAward, setSingleAward] = useState("");

  // Deployment Preview
  const [deploymentUrl, setDeploymentUrl] = useState("");
  const [deploymentName, setDeploymentName] = useState("");
  const [deletingProfile, setDeletingProfile] = useState(false);

  const isSubscribed = profile?.is_subscribed || false;

  // Preset pools
  const languagePresets = ["English", "Hindi", "Tamil", "Telugu", "Malayalam", "Kannada", "Spanish", "French", "German", "Mandarin", "Bengali"];
  const skillPresets = ["Method Acting", "Classical", "Improvisation", "Mime", "Physical Theatre", "Screen Acting", "Stunt Driving", "Dialect Mastery"];

  // Auto-calculate age from DOB
  const handleDobChange = (dob: string) => {
    setActorDob(dob);
    if (dob) {
      const birthYear = new Date(dob).getFullYear();
      const currentYear = new Date().getFullYear();
      if (birthYear > 1900 && birthYear <= currentYear) {
        setActorAge(currentYear - birthYear);
      }
    }
  };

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
          setActorAge(actorData.age || 25);
          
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
          setSelectedSkills(actorData.skills || []);
          setSelectedLanguages(actorData.languages || []);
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
          setTitleCardUrl(actorData.social_links?.title_card_url || "");
          setActorPhotos(actorData.photos || []);
          setShowreelUrl(actorData.showreel_url || "");
          setPreviousWorkLinks(actorData.previous_work_links || []);
          setInstagramLink(actorData.social_links?.instagram || "");
          setTwitterLink(actorData.social_links?.twitter || "");
          setImdbLink(actorData.social_links?.imdb || "");
          setActorAwards(actorData.awards || []);
          setDeploymentUrl(actorData.social_links?.deployment_url || "");
          setDeploymentName(actorData.social_links?.deployment_name || "");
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

  const handleFileUpload = async (file: File, folder: string, customFileName?: string) => {
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = customFileName 
        ? `${user.id}/${customFileName}.${fileExt}` 
        : `${user.id}/${Math.random()}.${fileExt}`;
      const filePath = `${folder}/${fileName}`;

      const { data, error: uploadErr } = await supabase.storage
        .from("actor-photos")
        .upload(filePath, file, { upsert: true });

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

  const handleAvatarClick = () => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
    } else {
      document.getElementById("headerProfilePhotoInput")?.click();
    }
  };

  const handleDeleteGalleryPhoto = async (idxToDelete: number) => {
    setError("");
    setSuccess("");
    const updatedPhotos = actorPhotos.filter((_, i) => i !== idxToDelete);
    setActorPhotos(updatedPhotos);

    try {
      const { error: dbErr } = await supabase
        .from("actor_profiles")
        .upsert({
          user_id: user.id,
          name: fullName || profile?.full_name || "Actor Profile",
          photos: updatedPhotos
        }, { onConflict: "user_id" });

      if (dbErr) throw dbErr;
      setSuccess("Gallery photo removed successfully!");
    } catch (err: any) {
      setError(err.message || "Failed to delete photo from database.");
    }
  };

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
      return;
    }
    const file = e.target.files?.[0];
    if (file) {
      setError("");
      setSuccess("");
      const url = await handleFileUpload(file, "profile", "avatar");
      if (url) {
        setActorPhotoUrl(url);
        try {
          const { error: dbErr } = await supabase
            .from("actor_profiles")
            .upsert({
              user_id: user.id,
              name: fullName || profile?.full_name || "Actor Profile",
              photo_url: url
            }, { onConflict: "user_id" });
          if (dbErr) throw dbErr;
          setSuccess("Profile photo updated successfully!");
          await fetchProfileData(user.id);
        } catch (err: any) {
          setError(err.message || "Failed to update profile photo.");
        }
      }
    }
  };

  const handleMultiplePhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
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

  const handleTitleCardChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
      return;
    }
    const file = e.target.files?.[0];
    if (file) {
      setError("");
      setSuccess("");
      const url = await handleFileUpload(file, "title-card", "cover");
      if (url) {
        setTitleCardUrl(url);
        try {
          const { error: dbErr } = await supabase
            .from("actor_profiles")
            .upsert({
              user_id: user.id,
              name: fullName || profile?.full_name || "Actor Profile",
              social_links: {
                ...actorProfile?.social_links,
                title_card_url: url
              }
            }, { onConflict: "user_id" });
          if (dbErr) throw dbErr;
          setSuccess("Cover banner updated successfully!");
          await fetchProfileData(user.id);
        } catch (err: any) {
          setError(err.message || "Failed to update cover banner.");
        }
      }
    }
  };

  const handleDeleteProfile = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete your creator profile? This will delete your casting specs, portfolio stills, cover photo, and social links from the database. This action cannot be undone."
    );
    if (!confirmed) return;

    setDeletingProfile(true);
    setError("");
    setSuccess("");

    try {
      // 1. Delete from actor_profiles
      const { error: deleteErr } = await supabase
        .from("actor_profiles")
        .delete()
        .eq("user_id", user.id);

      if (deleteErr) throw deleteErr;

      // 2. Reset profiles role to 'user'
      const { error: profileErr } = await supabase
        .from("profiles")
        .update({
          role: "user",
          bio: "",
          project_name: ""
        })
        .eq("id", user.id);

      if (profileErr) throw profileErr;

      setSuccess("Profile deleted successfully. Redirecting...");
      setTimeout(() => {
        router.push("/creator");
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Failed to delete profile.");
      setDeletingProfile(false);
    }
  };

  // Modular Save Handler
  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      let actorPayload: any = { user_id: user.id };

      // 1. Validation and Payload construction per modal
      if (activeModal === "header") {
        if (!fullName.trim()) throw new Error("Full Name is required.");
        if (!actorDob) throw new Error("Date of Birth is required.");
        if (!actorLocation.trim()) throw new Error("Location is required.");
        if (!actorEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actorEmail)) {
          throw new Error("A valid contact email is required.");
        }

        const gender = genderSelected === "specify" ? customGender.trim() : genderSelected;

        // Profiles update
        const { error: profileUpdateError } = await supabase
          .from("profiles")
          .update({
            full_name: fullName.trim(),
            bio: bio.trim(),
          })
          .eq("id", user.id);

        if (profileUpdateError) throw profileUpdateError;

        actorPayload = {
          ...actorPayload,
          name: fullName.trim(),
          dob: actorDob,
          age: actorAge,
          gender: gender || null,
          location: actorLocation.trim(),
          email: actorEmail.trim().toLowerCase()
        };
      }

      else if (activeModal === "skills") {
        if (selectedSkills.length === 0) throw new Error("Please select or add at least one specialized skill.");
        if (selectedLanguages.length === 0) throw new Error("Please select or add at least one language.");

        actorPayload = {
          ...actorPayload,
          skills: selectedSkills,
          languages: selectedLanguages,
          experience_years: parseInt(actorExperience) || 0,
          actor_type: actorType,
          availability_status: availabilityStatus
        };
      }

      else if (activeModal === "physical") {
        if (!actorHeight.trim() || isNaN(Number(actorHeight))) {
          throw new Error("Height must be a valid number in cm.");
        }
        if (!actorWeight.trim()) throw new Error("Weight is required.");

        const skinTone = skinToneSelected === "specify" ? customSkinTone.trim() : skinToneSelected;

        actorPayload = {
          ...actorPayload,
          height: actorHeight.trim(),
          weight: actorWeight.trim(),
          skin_tone: skinTone || null
        };
      }

      else if (activeModal === "media") {
        actorPayload = {
          ...actorPayload,
          photo_url: actorPhotoUrl || null,
          photos: actorPhotos,
          showreel_url: showreelUrl || null,
          social_links: {
            ...actorProfile?.social_links,
            title_card_url: titleCardUrl || null
          }
        };
      }

      else if (activeModal === "work") {
        actorPayload = {
          ...actorPayload,
          previous_work_links: previousWorkLinks
        };
      }

      else if (activeModal === "socials") {
        actorPayload = {
          ...actorPayload,
          social_links: {
            ...actorProfile?.social_links,
            instagram: instagramLink.trim(),
            twitter: twitterLink.trim(),
            imdb: imdbLink.trim(),
          },
          awards: actorAwards
        };
      }

      else if (activeModal === "deployment") {
        actorPayload = {
          ...actorPayload,
          social_links: {
            ...actorProfile?.social_links,
            deployment_url: deploymentUrl.trim(),
            deployment_name: deploymentName.trim(),
          }
        };
      }

      // Upsert only the modified fields into actor_profiles
      const { error: actorUpsertError } = await supabase
        .from("actor_profiles")
        .upsert(actorPayload, { onConflict: "user_id" });

      if (actorUpsertError) throw actorUpsertError;

      setSuccess("Section updated successfully!");
      await fetchProfileData(user.id);
      setTimeout(() => setActiveModal(null), 800);
    } catch (err: any) {
      setError(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenGatedModal = (modal: ModalType) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
    } else {
      setActiveModal(modal);
    }
  };

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages(prev =>
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    );
  };

  const toggleSkill = (skill: string) => {
    setSelectedSkills(prev =>
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center w-full relative z-10 py-40">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="font-body-md text-on-surface-variant">Loading LinkedIn builder...</p>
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
      ];

  return (
    <div className="space-y-8 pb-16 text-left">
      {/* Page Header */}
      <header className="flex justify-between items-end border-b border-white/10 pb-6">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2 tracking-widest">TALENT PROFILE BUILDER</p>
          <h2 className="font-headline-md text-headline-md text-on-surface">Interactive Profile Editor</h2>
          <p className="text-sm text-on-surface-variant/80 mt-1">
            Build your casting presence block-by-block. Changes are saved dynamically.
          </p>
        </div>
        <div className="flex gap-4">
          <Link
            href="/talent/1"
            className="bg-transparent border border-white/10 text-on-surface-variant hover:text-on-surface hover:border-white/20 font-button-text text-button-text py-2.5 px-5 rounded-lg transition-all duration-200 flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">visibility</span>
            Preview Profile
          </Link>
        </div>
      </header>

      {/* --- LINKEDIN PROFILE BUILDING BLOCKS --- */}
      <div className="grid grid-cols-12 gap-gutter items-start">
        {/* Left Side: Modular Blocks */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          
          {/* BLOCK 1: Profile Header with Cover Banner */}
          <section className="bg-surface-container/40 border border-white/10 rounded-xl relative group overflow-hidden">
            {/* Title Card Banner */}
            <div className="h-48 w-full bg-surface-container-low relative">
              {titleCardUrl ? (
                <img src={titleCardUrl} alt="Cover Banner" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-on-surface-variant/40 bg-white/[0.02]">
                  <span className="material-symbols-outlined text-4xl text-primary/40">image</span>
                  <span className="ml-2 text-xs font-label-caps tracking-wider">No Cover Banner Added</span>
                </div>
              )}
              <button
                onClick={() => handleOpenGatedModal("media")}
                className="absolute top-4 right-4 bg-black/60 hover:bg-black/80 text-white border border-white/10 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer flex items-center gap-1 z-10 transition-colors"
              >
                <span className="material-symbols-outlined text-[14px]">photo_camera</span>
                Edit Cover Banner
              </button>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e12] via-transparent to-transparent"></div>
            </div>

            {/* Profile details block offset slightly over the banner */}
            <div className="p-6 pt-0 -mt-12 relative z-10 flex flex-col md:flex-row gap-6 items-start">
              <div
                onClick={handleAvatarClick}
                className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-primary p-0.5 relative cursor-pointer hover:opacity-80 transition-all group/avatar shadow-2xl shrink-0"
              >
                {actorPhotoUrl ? (
                  <img src={actorPhotoUrl} alt="Avatar" className="w-full h-full object-cover rounded-2xl" />
                ) : (
                  <div className="w-full h-full bg-surface-container-low flex items-center justify-center text-on-surface-variant rounded-2xl">
                    <span className="material-symbols-outlined text-[40px]">person</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-all text-white">
                  <span className="material-symbols-outlined text-[20px]">cloud_upload</span>
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleProfilePhotoChange}
                className="hidden"
                id="headerProfilePhotoInput"
              />
              <div className="space-y-2 flex-grow pt-8 md:pt-12 relative">
                <button
                  onClick={() => setActiveModal("header")}
                  className="absolute -top-4 md:-top-8 right-0 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-surface-container-high border border-white/5 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">edit</span>
                  Edit Header
                </button>

                <h3 className="font-headline-md text-headline-md text-on-surface font-bold flex items-center gap-2">
                  {fullName || "Add your Name"}
                  {isSubscribed && (
                    <span className="material-symbols-outlined text-primary text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      verified
                    </span>
                  )}
                </h3>
                <p className="text-primary font-bold text-sm capitalize">{profile?.role || "Actor / Actress"}</p>
                
                <div className="flex flex-wrap gap-4 text-xs text-on-surface-variant pt-2">
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-primary">location_on</span>
                    {actorLocation || "Add location"}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-primary">mail</span>
                    {actorEmail || "Add contact email"}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-primary">calendar_month</span>
                    DOB: {actorDob || "Add DOB"} {actorAge ? `(Age: ${actorAge})` : ""}
                  </span>
                </div>

                <p className="text-sm text-on-surface-variant/90 mt-4 border-t border-white/5 pt-4">
                  {bio || "Write a brief description of your creative focus..."}
                </p>
              </div>
            </div>
          </section>

          {/* BLOCK 2: Professional Details */}
          <section className="bg-surface-container/40 border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => setActiveModal("skills")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-surface-container-high border border-white/5 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">edit</span>
              Edit Experience & Skills
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold">
              Professional Parameters
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div>
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Experience</p>
                <p className="text-body-lg font-bold text-on-surface">{actorExperience} Years</p>
              </div>
              <div>
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Actor Type</p>
                <p className="text-body-lg font-bold text-on-surface">{actorType}</p>
              </div>
              <div>
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase">Availability</p>
                <span className="inline-block mt-1.5 px-3 py-1 rounded bg-primary/10 border border-primary/20 text-primary text-xs capitalize">
                  {availabilityStatus}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase mb-2">Specialized Skills</p>
                <div className="flex flex-wrap gap-2">
                  {selectedSkills.length > 0 ? (
                    selectedSkills.map((skill, idx) => (
                      <span key={idx} className="bg-white/5 border border-white/10 text-on-surface px-3 py-1 rounded-full text-xs">
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-on-surface-variant/50">+ Add specialized skills (e.g. Method acting)</span>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase mb-2">Languages Spoken</p>
                <div className="flex flex-wrap gap-2">
                  {selectedLanguages.length > 0 ? (
                    selectedLanguages.map((lang, idx) => (
                      <span key={idx} className="bg-primary/5 border border-primary/20 text-primary px-3 py-1 rounded-full text-xs">
                        {lang}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-on-surface-variant/50">+ Add languages you speak</span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* BLOCK 3: Curated Gallery & Stills (Pro) */}
          <section className="bg-surface-container/40 border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => handleOpenGatedModal("media")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-surface-container-high border border-white/5 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer"
            >
              {isSubscribed ? (
                <>
                  <span className="material-symbols-outlined text-[14px]">edit</span>
                  Edit Media
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[14px]">lock</span>
                  Unlock Gallery
                </>
              )}
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold flex items-center gap-2">
              Curated Gallery Stills
              {!isSubscribed && (
                <span className="bg-primary/10 text-primary text-[10px] px-2 py-0.5 rounded border border-primary/20">PRO GATED</span>
              )}
            </h4>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {galleryItems.map((item, idx) => (
                <div key={idx} className="group relative rounded-xl overflow-hidden aspect-[4/5] bg-surface-container border border-white/5">
                  <img src={item.image} alt={item.title} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                  {("isReel" in item && (item as any).isReel) && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <span className="material-symbols-outlined text-[36px] text-white">play_arrow</span>
                    </div>
                  )}
                </div>
              ))}
              <div
                onClick={() => handleOpenGatedModal("media")}
                className="rounded-xl border-2 border-dashed border-white/10 hover:border-primary/50 bg-surface-container/20 flex flex-col items-center justify-center aspect-[4/5] cursor-pointer transition-colors group"
              >
                <span className="material-symbols-outlined text-[24px] text-on-surface-variant group-hover:text-primary mb-2">
                  {isSubscribed ? "add" : "lock"}
                </span>
                <p className="text-[11px] font-label-caps text-on-surface-variant group-hover:text-on-surface">Add Photo</p>
              </div>
            </div>

            {showreelUrl && (
              <div className="mt-6 p-4 bg-surface-container-low rounded-lg border border-white/5">
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase mb-2">Showreel Video Link</p>
                <a href={showreelUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">video_library</span>
                  {showreelUrl}
                </a>
              </div>
            )}
          </section>

          {/* BLOCK 4: Previous Work Links (Pro) */}
          <section className="bg-surface-container/40 border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => handleOpenGatedModal("work")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-surface-container-high border border-white/5 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer"
            >
              {isSubscribed ? (
                <>
                  <span className="material-symbols-outlined text-[14px]">edit</span>
                  Edit Links
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[14px]">lock</span>
                  Unlock Links
                </>
              )}
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold flex items-center gap-2">
              Previous Work & IMDb Projects
              {!isSubscribed && (
                <span className="bg-primary/10 text-primary text-[10px] px-2 py-0.5 rounded border border-primary/20">PRO GATED</span>
              )}
            </h4>

            {previousWorkLinks.length > 0 ? (
              <div className="space-y-2">
                {previousWorkLinks.map((link, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-surface border border-white/5 px-4 py-2.5 rounded-lg text-sm">
                    <a href={link} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-2 truncate">
                      <span className="material-symbols-outlined text-[16px]">link</span>
                      {link}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant/50">No external project links added yet.</p>
            )}
          </section>

          {/* BLOCK 7: Project Deployment Preview (Vercel-Style) */}
          <section className="bg-surface-container/40 border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => handleOpenGatedModal("deployment")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-[#1C1F26] border border-white/10 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer z-10"
            >
              <span className="material-symbols-outlined text-[14px]">edit</span>
              Edit Deployment
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">cloud_sync</span>
              Deployment Details
            </h4>

            {/* Vercel Style Main Box */}
            <div className="bg-[#0c0e12]/90 border border-white/5 rounded-lg p-6 flex flex-col xl:flex-row gap-6 items-stretch shadow-2xl relative overflow-hidden">
              
              {/* Left Side: Mock Browser Web Preview */}
              <div className="flex-1 min-w-[280px] bg-[#181a1f] border border-white/10 rounded-lg overflow-hidden flex flex-col h-[280px]">
                {/* Browser Titlebar */}
                <div className="bg-surface-container/60 border-b border-white/5 px-3 py-2 flex items-center gap-1.5 shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-error/40"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-warning/40"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-success/40"></div>
                  <div className="ml-3 bg-white/5 rounded px-3 py-0.5 text-[9px] text-on-surface-variant/80 truncate max-w-[150px] font-label-caps">
                    {deploymentName || "Arishu Creators Hub"}
                  </div>
                </div>
                {/* Browser Viewport Frame */}
                <div className="flex-grow w-full relative bg-white/[0.01]">
                  {deploymentUrl ? (
                    <iframe
                      src={deploymentUrl}
                      className="w-full h-full border-0 pointer-events-none scale-90 origin-top"
                      title="Web preview"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-on-surface-variant/50">
                      <span className="material-symbols-outlined text-3xl text-primary/40 mb-2">web</span>
                      <p className="text-xs font-bold text-on-surface">No Preview Available</p>
                      <p className="text-[10px] text-on-surface-variant mt-1">Provide a deployment URL to show web preview</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side: Deployment Data Fields */}
              <div className="flex-1 flex flex-col justify-between py-1 text-sm space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] font-label-caps text-on-surface-variant uppercase block mb-1">Created</span>
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-[9px] font-bold text-primary font-label-caps uppercase">
                        {(fullName || "U").substring(0, 2)}
                      </div>
                      <span className="font-semibold text-on-surface text-xs">{fullName || "Joshwa37"}</span>
                      <span className="text-on-surface-variant text-[10px]">Jun 30</span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-label-caps text-on-surface-variant uppercase block mb-1">Status</span>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-success animate-pulse"></span>
                      <span className="font-semibold text-on-surface text-xs">Ready</span>
                      <span className="text-on-surface-variant text-[10px]">Stale</span>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <span className="text-[10px] font-label-caps text-on-surface-variant uppercase block mb-1">Domains</span>
                    {deploymentUrl ? (
                      <a
                        href={deploymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline font-mono text-xs flex items-center gap-1 truncate"
                      >
                        <span className="material-symbols-outlined text-xs">link</span>
                        {deploymentUrl.replace(/(^\w+:|^)\/\//, "")}
                      </a>
                    ) : (
                      <span className="text-on-surface-variant/50 text-xs italic">No domains configured</span>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <span className="text-[10px] font-label-caps text-on-surface-variant uppercase block mb-1">Source</span>
                    <div className="flex items-center gap-1 text-xs">
                      <span className="material-symbols-outlined text-xs text-on-surface-variant">schema</span>
                      <span className="font-mono text-on-surface text-xs">master</span>
                      <span className="text-on-surface-variant/50 text-[10px] ml-2 truncate">
                        - 43059bb Deployment preview is created
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Accordion headers matching Vercel UI layout */}
            <div className="mt-4 space-y-2.5">
              <div className="flex justify-between items-center bg-[#0c0e12]/40 hover:bg-[#0c0e12]/60 border border-white/5 px-4 py-3 rounded-lg text-xs cursor-pointer transition-colors">
                <span className="font-semibold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">tune</span>
                  Deployment Settings
                </span>
                <span className="bg-primary/10 text-primary border border-primary/20 text-[9px] px-2 py-0.5 rounded-full font-label-caps font-bold">
                  4 Recommendations
                </span>
              </div>
              
              <div className="flex justify-between items-center bg-[#0c0e12]/40 hover:bg-[#0c0e12]/60 border border-white/5 px-4 py-3 rounded-lg text-xs cursor-pointer transition-colors">
                <span className="font-semibold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">terminal</span>
                  Build Logs
                </span>
                <span className="material-symbols-outlined text-on-surface-variant text-[16px]">expand_more</span>
              </div>

              <div className="flex justify-between items-center bg-[#0c0e12]/40 hover:bg-[#0c0e12]/60 border border-white/5 px-4 py-3 rounded-lg text-xs cursor-pointer transition-colors">
                <span className="font-semibold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-on-surface-variant">segment</span>
                  Deployment Summary
                </span>
                <span className="material-symbols-outlined text-on-surface-variant text-[16px]">expand_more</span>
              </div>
            </div>
          </section>

        </div>

        {/* Right Side: Physical & Social Panels */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          
          {/* BLOCK 5: Physical Stats */}
          <section className="bg-[#1C1F26]/80 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => setActiveModal("physical")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-surface-container-high border border-white/5 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">edit</span>
              Edit
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold">
              Physical Stats
            </h4>

            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <p className="text-xs text-on-surface-variant">Height</p>
                <p className="text-sm font-bold text-on-surface">{actorHeight ? `${actorHeight} cm` : "Not specified"}</p>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <p className="text-xs text-on-surface-variant">Weight</p>
                <p className="text-sm font-bold text-on-surface">{actorWeight || "Not specified"}</p>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <p className="text-xs text-on-surface-variant">Skin Tone</p>
                <p className="text-sm font-bold text-on-surface capitalize">{actorProfile?.skin_tone || "Not specified"}</p>
              </div>
            </div>
          </section>

          {/* BLOCK 6: Social links & Awards */}
          <section className="bg-[#1C1F26]/80 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => setActiveModal("socials")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-surface-container-high border border-white/5 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">edit</span>
              Edit
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold">
              Socials & Accolades
            </h4>

            <div className="space-y-4">
              <div className="flex gap-4">
                {instagramLink && (
                  <a href={instagramLink} target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                  </a>
                )}
                {twitterLink && (
                  <a href={twitterLink} target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-[18px]">alternate_email</span>
                  </a>
                )}
                {imdbLink && (
                  <a href={imdbLink} target="_blank" rel="noopener noreferrer" className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-[18px]">movie</span>
                  </a>
                )}
              </div>

              <div>
                <p className="text-[11px] font-label-caps text-on-surface-variant uppercase mb-2">Awards & Recognitions</p>
                {actorAwards.length > 0 ? (
                  <ul className="space-y-2">
                    {actorAwards.map((award, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-xs text-on-surface-variant bg-white/[0.02] border border-white/5 p-2 rounded-lg">
                        <span className="material-symbols-outlined text-primary text-[14px]">military_tech</span>
                        {award}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-on-surface-variant/50">No awards listed.</p>
                )}
              </div>
            </div>
          </section>

          {/* DANGER ZONE: Delete Profile Card */}
          <section className="bg-error/5 border border-error/20 rounded-xl p-6 relative">
            <h4 className="font-headline-sm text-headline-sm text-error mb-2 font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">warning</span>
              Danger Zone
            </h4>
            <p className="text-xs text-on-surface-variant mb-4">
              Permanently delete your casting portfolio card, headshots, timelines, and deployment configurations from Supabase.
            </p>
            <button
              onClick={handleDeleteProfile}
              disabled={deletingProfile}
              className="w-full bg-error hover:bg-error-container text-white font-button-text text-button-text py-2.5 rounded-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer font-bold disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">delete</span>
              {deletingProfile ? "Deleting..." : "Delete Creator Profile"}
            </button>
          </section>

        </div>
      </div>

      {/* --- FOCUSED POPUP EDIT MODALS --- */}
      {activeModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in text-left">
          <div className="relative bg-[#181a1f] border border-white/10 rounded-xl w-full max-w-2xl shadow-2xl p-6 md:p-8 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-white/5 pb-4 mb-6">
              <div>
                <h3 className="font-headline-md text-headline-md text-primary font-bold capitalize">
                  Edit {activeModal} Details
                </h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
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

            <form onSubmit={handleSaveSection} className="space-y-6">

              {/* MODAL: HEADER INFO */}
              {activeModal === "header" && (
                <div className="space-y-6">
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

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="font-label-caps text-label-caps text-on-surface-variant block">Age / DOB</label>
                      <input
                        type="date"
                        value={actorDob}
                        onChange={(e) => handleDobChange(e.target.value)}
                        onClick={(e) => e.currentTarget.showPicker()}
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-label-caps text-label-caps text-on-surface-variant block">Age</label>
                      <div className="flex items-center border border-white/10 rounded-lg overflow-hidden bg-surface">
                        <button
                          type="button"
                          onClick={() => setActorAge(prev => Math.max(1, prev - 1))}
                          className="px-4 py-2.5 bg-white/5 hover:bg-white/10 border-r border-white/10 text-on-surface transition-colors cursor-pointer"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          value={actorAge}
                          onChange={(e) => setActorAge(parseInt(e.target.value) || 0)}
                          className="w-full bg-transparent border-none py-2.5 px-4 text-center text-body-md text-on-surface focus:outline-none focus:ring-0"
                          min="1"
                        />
                        <button
                          type="button"
                          onClick={() => setActorAge(prev => prev + 1)}
                          className="px-4 py-2.5 bg-white/5 hover:bg-white/10 border-l border-white/10 text-on-surface transition-colors cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="font-label-caps text-label-caps text-on-surface-variant block">Gender</label>
                      <select
                        value={genderSelected}
                        onChange={(e) => setGenderSelected(e.target.value)}
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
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
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-label-caps text-label-caps text-on-surface-variant block">Location</label>
                      <input
                        type="text"
                        value={actorLocation}
                        onChange={(e) => setActorLocation(e.target.value)}
                        placeholder="e.g. London, UK"
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Contact Email</label>
                    <input
                      type="email"
                      value={actorEmail}
                      onChange={(e) => setActorEmail(e.target.value)}
                      placeholder="actor@example.com"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Short Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[100px]"
                    />
                  </div>
                </div>
              )}

              {/* MODAL: SKILLS & LANGUAGES */}
              {activeModal === "skills" && (
                <div className="space-y-6">
                  {/* Languages Selector (Pills Layout) */}
                  <div className="space-y-2">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Languages Spoken</label>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {languagePresets.map((lang) => (
                        <button
                          type="button"
                          key={lang}
                          onClick={() => toggleLanguage(lang)}
                          className={`px-3 py-1.5 rounded-full text-xs font-label-caps border transition-all cursor-pointer ${
                            selectedLanguages.includes(lang)
                              ? "bg-primary/20 border-primary text-primary"
                              : "bg-surface border-white/10 text-on-surface-variant hover:text-on-surface"
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                    {/* Add custom Language */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customLanguage}
                        onChange={(e) => setCustomLanguage(e.target.value)}
                        placeholder="Add other language..."
                        className="flex-1 bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (customLanguage.trim() && !selectedLanguages.includes(customLanguage.trim())) {
                            setSelectedLanguages(prev => [...prev, customLanguage.trim()]);
                            setCustomLanguage("");
                          }
                        }}
                        className="px-4 py-2 bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-xs font-bold rounded-lg cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Skills Selector (Pills Layout) */}
                  <div className="space-y-2 border-t border-white/5 pt-4">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Specialized Skills / Acting Styles</label>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {skillPresets.map((skill) => (
                        <button
                          type="button"
                          key={skill}
                          onClick={() => toggleSkill(skill)}
                          className={`px-3 py-1.5 rounded-full text-xs font-label-caps border transition-all cursor-pointer ${
                            selectedSkills.includes(skill)
                              ? "bg-primary/20 border-primary text-primary"
                              : "bg-surface border-white/10 text-on-surface-variant hover:text-on-surface"
                          }`}
                        >
                          {skill}
                        </button>
                      ))}
                    </div>
                    {/* Add custom Skill */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customSkill}
                        onChange={(e) => setCustomSkill(e.target.value)}
                        placeholder="Add custom acting skill..."
                        className="flex-1 bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (customSkill.trim() && !selectedSkills.includes(customSkill.trim())) {
                            setSelectedSkills(prev => [...prev, customSkill.trim()]);
                            setCustomSkill("");
                          }
                        }}
                        className="px-4 py-2 bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-xs font-bold rounded-lg cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Other professional parameters */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-white/5 pt-4">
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
                        <option value="Film" className="bg-surface-container">Film</option>
                        <option value="TV" className="bg-surface-container">TV</option>
                        <option value="Web" className="bg-surface-container">Web</option>
                        <option value="Theatre / Stage" className="bg-surface-container">Theatre / Stage</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Availability Status</label>
                    <select
                      value={availabilityStatus}
                      onChange={(e) => setAvailabilityStatus(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                    >
                      <option value="available" className="bg-surface-container">Available</option>
                      <option value="busy" className="bg-surface-container">On Project</option>
                      <option value="unavailable" className="bg-surface-container">Unavailable</option>
                    </select>
                  </div>
                </div>
              )}

              {/* MODAL: PHYSICAL STATS */}
              {activeModal === "physical" && (
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Height (cm)</label>
                    <input
                      type="number"
                      value={actorHeight}
                      onChange={(e) => setActorHeight(e.target.value)}
                      placeholder="e.g. 178"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Weight (e.g. 70kg)</label>
                    <input
                      type="text"
                      value={actorWeight}
                      onChange={(e) => setActorWeight(e.target.value)}
                      placeholder="e.g. 68kg"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Skin Tone</label>
                    <select
                      value={skinToneSelected}
                      onChange={(e) => setSkinToneSelected(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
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
                      />
                    )}
                  </div>
                </div>
              )}

              {/* MODAL: MEDIA PORTFOLIO (Pro Gated) */}
              {activeModal === "media" && (
                <div className="space-y-6">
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

                  {/* Title Card / Cover Photo upload */}
                  <div className="space-y-3 border-t border-white/5 pt-4">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Title Card / Cover Photo (Pro)</label>
                    <div className="flex items-center gap-4">
                      <div className="w-24 h-12 rounded bg-surface border border-white/10 flex items-center justify-center overflow-hidden">
                        {titleCardUrl ? (
                          <img src={titleCardUrl} alt="Cover Preview" className="w-full h-full object-cover" />
                        ) : (
                          <span className="material-symbols-outlined text-on-surface-variant">image</span>
                        )}
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleTitleCardChange}
                        className="hidden"
                        id="modalTitleCardInput"
                      />
                      <label
                        htmlFor="modalTitleCardInput"
                        className="px-3 py-1.5 border border-primary/50 text-primary rounded-lg text-xs font-button-text cursor-pointer hover:bg-primary/5"
                      >
                        Upload Cover Banner
                      </label>
                    </div>
                  </div>

                  {/* Portfolio photos */}
                  <div className="space-y-3 border-t border-white/5 pt-4">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Portfolio Gallery (Pro)</label>
                    <div className="grid grid-cols-5 gap-3">
                      {actorPhotos.map((url, i) => (
                        <div key={i} className="aspect-square rounded-lg overflow-hidden border border-white/10 bg-surface relative group">
                          <img src={url} alt="Gallery Still" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none"></div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryPhoto(i)}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-error/90 hover:bg-error flex items-center justify-center text-white cursor-pointer z-10 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <span className="material-symbols-outlined text-[14px]">delete</span>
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
                  <div className="space-y-1.5 border-t border-white/5 pt-4">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Showreel Video Link (Pro)</label>
                    <input
                      type="url"
                      value={showreelUrl}
                      onChange={(e) => setShowreelUrl(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      className="w-full bg-surface border border-white/10 rounded-lg py-2 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>
                </div>
              )}

              {/* MODAL: PREVIOUS WORK (Pro Gated) */}
              {activeModal === "work" && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Previous Work / IMDb URLs (Pro)</label>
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
                          if (singleWorkLink.trim() && !previousWorkLinks.includes(singleWorkLink.trim())) {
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
                      <ul className="space-y-2 mt-4 bg-surface p-3 rounded-lg border border-white/5">
                        {previousWorkLinks.map((link, idx) => (
                          <li key={idx} className="flex justify-between items-center bg-[#15171c] border border-white/5 px-3 py-1.5 rounded text-xs text-on-surface-variant">
                            <span className="truncate max-w-sm">{link}</span>
                            <button
                              type="button"
                              onClick={() => setPreviousWorkLinks(prev => prev.filter((_, i) => i !== idx))}
                              className="text-error font-bold cursor-pointer"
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

              {/* MODAL: SOCIALS & AWARDS */}
              {activeModal === "socials" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">IMDb Artist Profile URL</label>
                    <input
                      type="url"
                      value={imdbLink}
                      onChange={(e) => setImdbLink(e.target.value)}
                      placeholder="https://imdb.com/name/nm..."
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                  </div>

                  {/* Awards block */}
                  <div className="space-y-3 border-t border-white/5 pt-4">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Awards & Achievements</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={singleAward}
                        onChange={(e) => setSingleAward(e.target.value)}
                        placeholder="e.g. Sundance Best Lead Actor 2025"
                        className="flex-1 bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (singleAward.trim() && !actorAwards.includes(singleAward.trim())) {
                            setActorAwards(prev => [...prev, singleAward.trim()]);
                            setSingleAward("");
                          }
                        }}
                        className="px-4 py-2 bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-xs font-bold rounded-lg cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {actorAwards.length > 0 && (
                      <ul className="space-y-2 mt-4 bg-surface p-3 rounded-lg border border-white/5">
                        {actorAwards.map((award, idx) => (
                          <li key={idx} className="flex justify-between items-center bg-[#15171c] border border-white/5 px-3 py-1.5 rounded text-xs text-on-surface-variant">
                            <span className="truncate max-w-sm">{award}</span>
                            <button
                              type="button"
                              onClick={() => setActorAwards(prev => prev.filter((_, i) => i !== idx))}
                              className="text-error font-bold cursor-pointer"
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

              {/* MODAL: PROJECT DEPLOYMENT */}
              {activeModal === "deployment" && (
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Deployment Name</label>
                    <input
                      type="text"
                      value={deploymentName}
                      onChange={(e) => setDeploymentName(e.target.value)}
                      placeholder="e.g. Arishu Creators Hub"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-label-caps text-label-caps text-on-surface-variant block">Deployment Domain / URL</label>
                    <input
                      type="url"
                      value={deploymentUrl}
                      onChange={(e) => setDeploymentUrl(e.target.value)}
                      placeholder="https://25-k-project-19gl-git-master-actorfunding.vercel.app"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Modal Footer Actions */}
              <div className="flex justify-end gap-3 border-t border-white/5 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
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
    </div>
  );
}
