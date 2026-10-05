"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { apiFetch, authHeaders } from "@/lib/api";
import { FieldLabel, FieldError, RequiredLegend, fieldStateProps, invalidRing } from "@/components/FormField";
import {
  validateFields,
  summariseErrors,
  required,
  requiredList,
  maxLength,
  email as emailRule,
  url as urlRule,
  integerBetween,
  numberBetween,
  dateOfBirth,
  type FieldErrors,
  type Validator,
} from "@/lib/validation";
import { ALL_LANGUAGES, ALL_COUNTRIES, getStatesForCountry } from "@/lib/constants";
import { errorMessage } from "@/lib/types";
import type { Profile, ActorProfile } from "@/lib/types";

type ModalType = "header" | "skills" | "physical" | "media" | "work" | "socials" | "deployment" | null;

export default function PortfolioPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [actorProfile, setActorProfile] = useState<ActorProfile | null>(null);

  // Active modal track
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // --- FORM FIELDS STATE (Modularly bound) ---
  // Header Info
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [actorLocation, setActorLocation] = useState(""); // Combined "State, Country"
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [customCountry, setCustomCountry] = useState("");
  const [customState, setCustomState] = useState("");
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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);


  const isSubscribed = profile?.is_subscribed || false;

  // Preset pools
  const skillPresets = ["Method Acting", "Classical", "Improvisation", "Mime", "Physical Theatre", "Screen Acting", "Stunt Driving", "Dialect Mastery"];
  const [langSearch, setLangSearch] = useState("");
  const [showLangDropdown, setShowLangDropdown] = useState(false);
  const [countrySearch, setCountrySearch] = useState<string | null>(null);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [stateSearch, setStateSearch] = useState<string | null>(null);
  const [showStateDropdown, setShowStateDropdown] = useState(false);
  const filteredLangOptions = ALL_LANGUAGES.filter(
    (l) => l.toLowerCase().includes(langSearch.toLowerCase()) && !selectedLanguages.includes(l)
  );
  const filteredCountryOptions = ALL_COUNTRIES.filter(
    (c) => c.toLowerCase().includes((countrySearch ?? "").toLowerCase())
  );
  const availableStates = getStatesForCountry(selectedCountry === "Others" ? "" : selectedCountry);
  const filteredStateOptions = availableStates.filter(
    (s) => s.toLowerCase().includes((stateSearch ?? "").toLowerCase())
  );
  // Sync actorLocation whenever country or state changes
  const buildLocation = (country: string, state: string, cCustom: string, sCustom: string) => {
    const finalCountry = country === "Others" ? cCustom : country;
    const finalState = state === "Others" ? sCustom : state;
    return [finalState, finalCountry].filter(Boolean).join(", ");
  };

  // Auto-calculate age from DOB (accurate - considers month and day)
  const handleDobChange = (dob: string) => {
    setActorDob(dob);
    if (dob) {
      const birth = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age -= 1; // Birthday hasn't occurred yet this year
      }
      if (birth.getFullYear() > 1900 && birth.getFullYear() <= today.getFullYear()) {
        setActorAge(age);
      }
    }
  };

  const populateStateFromData = (prof: Profile | null, actorProf: ActorProfile | null) => {
    if (prof) {
      setFullName(prof.full_name || "");
      setBio(prof.bio || "");
    } else {
      setFullName("");
      setBio("");
    }

    if (actorProf) {
      setActorDob(actorProf.dob || "");
      setActorAge(actorProf.age || 25);

      const genders = ["male", "female", "trans", "others"];
      if (actorProf.gender && genders.includes(actorProf.gender)) {
        setGenderSelected(actorProf.gender);
        setCustomGender("");
      } else if (actorProf.gender) {
        setGenderSelected("specify");
        setCustomGender(actorProf.gender);
      } else {
        setGenderSelected("male");
        setCustomGender("");
      }

      setActorLocation(actorProf.location || "");
      setActorEmail(actorProf.email || "");
      setActorExperience(actorProf.experience_years?.toString() || "0");
      setActorType(actorProf.actor_type || "Film");
      setSelectedSkills(actorProf.skills || []);
      setSelectedLanguages(actorProf.languages || []);
      setAvailabilityStatus(actorProf.availability_status || "available");
      setActorHeight(actorProf.height || "");
      setActorWeight(actorProf.weight || "");

      const tones = ["fair", "medium", "olive", "brown", "dark"];
      if (actorProf.skin_tone && tones.includes(actorProf.skin_tone)) {
        setSkinToneSelected(actorProf.skin_tone);
        setCustomSkinTone("");
      } else if (actorProf.skin_tone) {
        setSkinToneSelected("specify");
        setCustomSkinTone(actorProf.skin_tone);
      } else {
        setSkinToneSelected("medium");
        setCustomSkinTone("");
      }

      setActorPhotoUrl(actorProf.photo_url || "");
      setTitleCardUrl(actorProf.social_links?.title_card_url || "");
      setActorPhotos(actorProf.photos || []);
      setShowreelUrl(actorProf.showreel_url || "");
      setPreviousWorkLinks(actorProf.previous_work_links || []);
      setInstagramLink(actorProf.social_links?.instagram || "");
      setTwitterLink(actorProf.social_links?.twitter || "");
      setImdbLink(actorProf.social_links?.imdb || "");
      setActorAwards(actorProf.awards || []);
      setDeploymentUrl(actorProf.social_links?.deployment_url || "");
      setDeploymentName(actorProf.social_links?.deployment_name || "");
    } else {
      setActorDob("");
      setActorAge(25);
      setGenderSelected("male");
      setCustomGender("");
      setActorLocation("");
      setActorEmail("");
      setActorExperience("0");
      setActorType("Film");
      setSelectedSkills([]);
      setSelectedLanguages([]);
      setAvailabilityStatus("available");
      setActorHeight("");
      setActorWeight("");
      setSkinToneSelected("medium");
      setCustomSkinTone("");
      setActorPhotoUrl("");
      setTitleCardUrl("");
      setActorPhotos([]);
      setShowreelUrl("");
      setPreviousWorkLinks([]);
      setInstagramLink("");
      setTwitterLink("");
      setImdbLink("");
      setActorAwards([]);
      setDeploymentUrl("");
      setDeploymentName("");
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

      let actorData = null;
      if (data) {
        // Fetch actor details
        const { data: aData, error: actorError } = await supabase
          .from("actor_profiles")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();

        if (actorError) throw actorError;
        actorData = aData;
        setActorProfile(aData);
      }

      populateStateFromData(data, actorData);
    } catch (err) {
      console.error("Error fetching portfolio details:", errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Fetch profile data ONCE on initial mount only.
    // We must NOT re-fetch inside onAuthStateChange because Supabase fires
    // TOKEN_REFRESHED every time the user returns to the tab, which would
    // overwrite all unsaved form edits.
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/login?redirectTo=/creator/portfolio");
        return;
      }
      setUser(session.user);
      fetchProfileData(session.user.id);
    });

    // Only listen for true sign-out to redirect — ignore TOKEN_REFRESHED
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        router.push("/login?redirectTo=/creator/portfolio");
      }
      // Do NOT call fetchProfileData here — it would reset unsaved form state
    });

    return () => subscription.unsubscribe();
  }, [router]);

  const handleFileUpload = async (file: File, folder: string, customFileName?: string) => {
    const bucket = "actor-photos";

    if (!user) return null;
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = customFileName
        ? `${user.id}/${folder}/${customFileName}.${fileExt}`
        : `${user.id}/${folder}/${Date.now()}.${fileExt}`;

      const { error: uploadErr } = await supabase.storage
        .from(bucket)
        .upload(fileName, file, { upsert: true, cacheControl: "3600" });

      if (uploadErr) throw uploadErr;

      const { data: { publicUrl } } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

      const cacheBustedUrl = `${publicUrl}?t=${Date.now()}`;
      return cacheBustedUrl;
    } catch (err) {
      console.error("Storage upload failure:", errorMessage(err));
      setError(`Failed to upload image. Please verify the 'actor-photos' bucket exists and is public in your Supabase storage.`);
      return null;
    }
  };

  const deleteStorageFileByUrl = async (fileUrl: string) => {
    if (!fileUrl) return;
    try {
      const bucket = "actor-photos";
      const marker = `/public/${bucket}/`;
      const idx = fileUrl.indexOf(marker);
      if (idx !== -1) {
        const filePath = decodeURIComponent(fileUrl.substring(idx + marker.length));
        await supabase.storage.from(bucket).remove([filePath]);
      }
    } catch (err) {
      console.error("Error removing storage file:", err);
    }
  };

  const clearStorageFolder = async (folderPath: string, bucket: string = "actor-photos") => {
    try {
      const { data, error } = await supabase.storage.from(bucket).list(folderPath);
      if (error) throw error;
      if (data && data.length > 0) {
        const filesToRemove = data.map((file) => `${folderPath}/${file.name}`);
        await supabase.storage.from(bucket).remove(filesToRemove);
      }
    } catch (err) {
      console.error("Error clearing storage folder:", err);
    }
  };

  const handleAvatarClick = () => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
    } else {
      document.getElementById("headerProfilePhotoInput")?.click();
    }
  };

  // ── Skills helpers ──────────────────────────────────────────────────────
  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !selectedSkills.includes(trimmed)) {
      setSelectedSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkill("");
  };

  // ── Cancel Modal & Reset Unsaved Edits ──────────────────────────────────
  const handleCancelModal = () => {
    setActiveModal(null);
    setError("");
    setSuccess("");
    // Revert form states back to saved DB profile data so unsaved changes are discarded
    populateStateFromData(profile, actorProfile);
  };

  const handleDeleteGalleryPhoto = async (idxToDelete: number) => {
    setError("");
    setSuccess("");
    const urlToDelete = actorPhotos[idxToDelete];
    const updatedPhotos = actorPhotos.filter((_, i) => i !== idxToDelete);
    setActorPhotos(updatedPhotos);

    if (urlToDelete) {
      await deleteStorageFileByUrl(urlToDelete);
    }
    setSuccess("Photo removed from gallery selection. Click 'Save Changes' to apply.");
  };

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = "";
    setError("");
    setSuccess("");

    const url = await handleFileUpload(file, "profile", "avatar");
    if (url) {
      setActorPhotoUrl(url);
      setSuccess("Profile photo uploaded! Click 'Save Changes' to save your profile.");
    }
  };

  const handleMultiplePhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
      return;
    }

    if (actorPhotos.length >= 10) {
      setError("Maximum 10 portfolio images allowed. Please remove an existing photo before uploading more.");
      return;
    }

    const files = e.target.files;
    if (files) {
      const remainingSlots = 10 - actorPhotos.length;
      const filesToUpload = Array.from(files).slice(0, remainingSlots);

      if (files.length > remainingSlots) {
        setError(`Only ${remainingSlots} more photo(s) can be added (max 10 total). First ${remainingSlots} file(s) will be uploaded.`);
      }

      const urls: string[] = [];
      for (const file of filesToUpload) {
        const url = await handleFileUpload(file, "portfolio");
        if (url) urls.push(url);
      }
      const updatedPhotos = [...actorPhotos, ...urls];
      setActorPhotos(updatedPhotos);
      setSuccess("Gallery photo(s) uploaded! Click 'Save Changes' to save.");
    }
  };

  const handleTitleCardChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSubscribed) {
      router.push("/membership?returnTo=/creator/portfolio");
      return;
    }
    const file = e.target.files?.[0];
    if (file && user) {
      setError("");
      setSuccess("");
      await clearStorageFolder(`${user.id}/title-card`);
      const url = await handleFileUpload(file, "title-card", "cover");
      if (url) {
        setTitleCardUrl(url);
        setSuccess("Cover banner uploaded! Click 'Save Changes' to save.");
      }
    }
  };


  const handleDeleteProfile = async () => {
    setDeletingProfile(true);
    setError("");

    try {
      // Get current session token to authenticate the backend request
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("No active session. Please log in again.");

      // Call backend — uses service role to bypass RLS and delete actor_profiles only
      await apiFetch("/api/auth/delete-account", {
        method: "POST",
        headers: authHeaders(session.access_token, true),
      });

      // Stay logged in — redirect to /creator where onboarding form will appear
      setShowDeleteConfirm(false);
      router.push("/creator");

    } catch (err) {
      setError(errorMessage(err, "Failed to delete profile. Please try again."));
      setDeletingProfile(false);
    }
  };

  // Modular Save Handler
  // Rules per modal. The save handler used to check a handful of these inline
  // and ignore the rest: experience was `parseInt(x) || 0`, so "ten years"
  // silently saved as 0; height only had to be a number, so 5 was accepted as a
  // height in centimetres; and not one of the seven URL fields — showreel,
  // previous work, Instagram, Twitter, IMDb, deployment — was checked at all, so
  // a public profile could advertise a link that went nowhere.
  const sectionRules = (): Record<string, Validator[]> => {
    switch (activeModal) {
      case "header":
        return {
          fullName: [required("Full name"), maxLength("Full name", 120)],
          actorDob: [required("Date of birth"), dateOfBirth("Date of birth", 18)],
          actorLocation: [required("Location"), maxLength("Location", 120)],
          actorEmail: [required("Contact email"), emailRule("Contact email")],
          bio: [maxLength("Short bio", 1000)],
          ...(genderSelected === "specify" ? { customGender: [required("Gender")] } : {}),
        };
      case "skills":
        return {
          selectedSkills: [requiredList("skill")],
          selectedLanguages: [requiredList("language")],
          actorExperience: [required("Years of experience"), integerBetween("Years of experience", 0, 80)],
          actorType: [required("Actor type")],
          availabilityStatus: [required("Availability status")],
        };
      case "physical":
        return {
          actorHeight: [required("Height"), numberBetween("Height", 50, 260, (n) => `${n}cm`)],
          actorWeight: [required("Weight"), maxLength("Weight", 20)],
          ...(skinToneSelected === "specify" ? { customSkinTone: [required("Skin tone")] } : {}),
        };
      case "media":
        return { showreelUrl: [urlRule("Showreel link")] };
      case "socials":
        return {
          instagramLink: [urlRule("Instagram URL")],
          twitterLink: [urlRule("Twitter URL")],
          imdbLink: [urlRule("IMDb URL")],
        };
      case "deployment":
        return {
          ...(deploymentUrl.trim() || deploymentName.trim()
            ? {
                deploymentName: [required("Deployment name"), maxLength("Deployment name", 80)],
                deploymentUrl: [required("Deployment URL"), urlRule("Deployment URL")],
              }
            : {}),
        };
      default:
        return {};
    }
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!user) {
      setError("Your session has expired. Please sign in again.");
      return;
    }

    const errors = validateFields(sectionRules(), {
      fullName, actorDob, actorLocation, actorEmail, bio, customGender,
      selectedSkills, selectedLanguages, actorExperience, actorType, availabilityStatus,
      actorHeight, actorWeight, customSkinTone,
      showreelUrl, instagramLink, twitterLink, imdbLink,
      deploymentName, deploymentUrl,
    });

    // Every entry in a link list must also resolve, not just the first.
    if (activeModal === "work") {
      const bad = previousWorkLinks.findIndex((l) => urlRule("Each previous work link")(l));
      if (bad !== -1) {
        errors.previousWorkLinks = `Link ${bad + 1} must be a full URL, including https://`;
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(summariseErrors(errors));
      return;
    }

    setSaving(true);

    try {
      let actorPayload: Record<string, unknown> = {
        user_id: user.id,
        name: actorProfile?.name || fullName || profile?.full_name || "Actor Profile"
      };

      // 1. Validation and Payload construction per modal
      if (activeModal === "header") {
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
        actorPayload = {
          ...actorPayload,
          skills: selectedSkills,
          languages: selectedLanguages,
          // Validated as a whole number above, so no silent fallback to 0.
          experience_years: parseInt(actorExperience, 10),
          actor_type: actorType,
          availability_status: availabilityStatus
        };
      }

      else if (activeModal === "physical") {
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
    } catch (err) {
      setError(errorMessage(err, "Failed to update profile."));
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
        <p className="font-body-md text-on-surface-variant">Creative Workspace Loading...</p>
      </div>
    );
  }

  // Load photos (only render user-uploaded stills)
  const galleryItems = (actorPhotos || []).map((url, i) => ({
    title: `Portfolio Still #${i + 1}`,
    role: actorProfile?.actor_type || "Actor / Actress",
    status: "Public",
    image: url,
  }));

  return (
    <div className="space-y-8 pb-16 text-left">
      {/* Page Header */}
      <header className="flex justify-between items-end border-b border-white/10 pb-6">
        <div>
          <p className="font-label-caps text-label-caps text-primary mb-2 tracking-widest">TALENT PROFILE BUILDER</p>
          <h2 className="font-headline-md text-headline-md text-primary font-bold">Interactive Profile Editor</h2>
          <p className="text-sm text-on-surface-variant/80 mt-1">
            Build your casting presence block-by-block. Changes are saved dynamically.
          </p>
        </div>
        <div className="flex gap-4">
          {actorProfile ? (
            <Link
              href={`/talent/${actorProfile.user_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-transparent border border-white/10 text-on-surface-variant hover:text-on-surface hover:border-white/20 font-button-text text-button-text py-2.5 px-5 rounded-lg transition-all duration-200 flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">
                visibility
              </span>
              Preview Profile
            </Link>
          ) : (

            <span
              title="Create your profile first to preview it"
              className="bg-transparent border border-white/5 text-on-surface-variant/40 font-button-text text-button-text py-2.5 px-5 rounded-lg flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px]">visibility_off</span>
              Preview Profile
            </span>
          )}
        </div>
      </header>

      {/* --- PORTFOLIO PROFILE BUILDING BLOCKS --- */}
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
                  onClick={() => handleOpenGatedModal("header")}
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
              onClick={() => handleOpenGatedModal("skills")}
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
                  {("isReel" in item && Boolean((item as { isReel?: boolean }).isReel)) && (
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

          {/* BLOCK 7: Project Website Link (Attachment Card) */}
          <section className="bg-surface-container/40 border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => handleOpenGatedModal("deployment")}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1 bg-[#1C1F26] border border-white/10 px-3 py-1.5 rounded-lg text-xs font-button-text cursor-pointer z-10"
            >
              <span className="material-symbols-outlined text-[14px]">edit</span>
              Edit Link
            </button>

            <h4 className="font-headline-sm text-headline-sm text-on-surface mb-6 border-b border-white/5 pb-2 font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">link</span>
              Portfolio Project Link
            </h4>

            {deploymentUrl ? (
              <>
                <a
                  href={deploymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-[#0c0e12] border border-white/5 hover:border-primary/30 rounded-xl overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 group"
                >
                  <div className="flex flex-col md:flex-row items-stretch">
                    {/* Left Side: Thumbnail Preview or Link Icon */}
                    <div className="w-full md:w-48 bg-[#181a1f] border-b md:border-b-0 md:border-r border-white/5 relative aspect-video md:aspect-auto flex items-center justify-center shrink-0 overflow-hidden">
                      <iframe
                        src={deploymentUrl}
                        className="w-full h-full border-0 pointer-events-none scale-75 origin-center opacity-60 group-hover:opacity-85 transition-opacity min-h-[120px]"
                        title="Web preview"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors"></div>
                    </div>

                    {/* Right Side: Metadata Description */}
                    <div className="flex-1 p-5 flex flex-col justify-between space-y-3">
                      <div>
                        <h5 className="font-semibold text-on-surface group-hover:text-primary transition-colors text-sm mb-1 line-clamp-1">
                          {deploymentName || "My Project Live Site"}
                        </h5>
                        <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
                          Explore the interactive casting portfolio and creative works. Click to open the live deployed site in a new browser window.
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-primary font-mono truncate">
                        <span className="material-symbols-outlined text-xs">link</span>
                        {deploymentUrl.replace(/(^\w+:|^)\/\//, "")}
                      </div>
                    </div>
                  </div>
                </a>

                {/* Attached Info Note */}
                <div className="mt-4 p-4 rounded-xl bg-[#0c0e12] border border-white/10 flex items-center gap-3">
                  <span className="material-symbols-outlined text-xl text-primary">
                    check_circle
                  </span>
                  <div>
                    <p className="text-xs font-bold text-on-surface">
                      Portfolio Link Attached
                    </p>
                    <p className="text-[11px] text-on-surface-variant/70 mt-0.5">
                      A &ldquo;View Portfolio&rdquo; button is displayed on your public profile so visitors can explore your work.
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-[#0c0e12]/40 border border-white/5 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center">
                <span className="material-symbols-outlined text-3xl text-on-surface-variant/40 mb-2">add_link</span>
                <p className="text-xs font-bold text-on-surface">No Portfolio Link Attached</p>
                <p className="text-[10px] text-on-surface-variant mt-1">Add your live portfolio or website link to display a &ldquo;View Portfolio&rdquo; button on your public profile</p>
              </div>
            )}
          </section>


        </div>

        {/* Right Side: Physical & Social Panels */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          
          {/* BLOCK 5: Physical Stats */}
          <section className="bg-[#1C1F26]/80 backdrop-blur-xl border border-white/10 rounded-xl p-6 relative">
            <button
              onClick={() => handleOpenGatedModal("physical")}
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
              onClick={() => handleOpenGatedModal("socials")}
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

          <section className="bg-error/5 border border-error/20 rounded-xl p-6 relative">
            <h4 className="font-headline-sm text-headline-sm text-error mb-2 font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">warning</span>
              Delete Portfolio
            </h4>
            <p className="text-xs text-on-surface-variant mb-4">
              Permanently removes your public talent profile — headshots, gallery, showreel,
              casting details and portfolio links. Your account, campaigns and contribution
              history are not affected. This cannot be undone.
            </p>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              disabled={deletingProfile}
              className="w-full bg-error hover:bg-error-container text-white font-button-text text-button-text py-2.5 rounded-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer font-bold disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">delete</span>
              {deletingProfile ? "Deleting…" : "Delete Portfolio"}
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
                onClick={handleCancelModal}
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

            <form onSubmit={handleSaveSection} className="space-y-6" onInput={() => setFieldErrors({})}>

              {/* MODAL: HEADER INFO */}
              {activeModal === "header" && (
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="fullName" className="font-label-caps text-label-caps text-on-surface-variant block" required>Full Name</FieldLabel>
                    <input
                      id="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                    <FieldError name="fullName" message={fieldErrors.fullName} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <FieldLabel htmlFor="actorDob" className="font-label-caps text-label-caps text-on-surface-variant block" required>Age / DOB</FieldLabel>
                      <input
                      id="actorDob"
                        type="date"
                        value={actorDob}
                        onChange={(e) => handleDobChange(e.target.value)}
                        onClick={(e) => e.currentTarget.showPicker()}
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer"
                        required
                      />
                      <FieldError name="actorDob" message={fieldErrors.actorDob} />
                    </div>

                    <div className="space-y-1.5">
                      <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Age</FieldLabel>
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
                      <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Gender</FieldLabel>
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
                        <>
                          <input
                            type="text"
                            value={customGender}
                            onChange={(e) => setCustomGender(e.target.value)}
                            placeholder="Enter gender"
                            className={"mt-2 w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.customGender)}
                            required
                            {...fieldStateProps("customGender", fieldErrors.customGender)}
                          />
                          <FieldError name="customGender" message={fieldErrors.customGender} />
                        </>
                      )}
                    </div>

                    {/* LOCATION: Country + State cascade */}
                    <div className="space-y-3">
                      <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block" required>Location</FieldLabel>
                      <FieldError name="actorLocation" message={fieldErrors.actorLocation} />

                      {/* Country Dropdown */}
                      <div className="space-y-1">
                        <p className="text-[10px] text-on-surface-variant/60 uppercase tracking-widest">Country <span className="text-red-500 font-bold ml-1" aria-hidden="true">*</span></p>
                        <div className="relative">
                          <input
                            type="text"
                            value={countrySearch ?? selectedCountry}
                            onChange={(e) => { setCountrySearch(e.target.value); setShowCountryDropdown(true); }}
                            onFocus={() => { setCountrySearch(selectedCountry); setShowCountryDropdown(true); }}
                            onBlur={() => setTimeout(() => setShowCountryDropdown(false), 150)}
                            placeholder="Search country..."
                            className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                            required
                          />
                          {showCountryDropdown && filteredCountryOptions.length > 0 && (
                            <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-48 overflow-y-auto">
                              {filteredCountryOptions.slice(0, 80).map((country) => (
                                <button key={country} type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setSelectedCountry(country);
                                    setSelectedState("");
                                    setCustomCountry("");
                                    setCustomState("");
                                    setCountrySearch(null);
                                    setShowCountryDropdown(false);
                                    setActorLocation(buildLocation(country, "", "", ""));
                                  }}
                                  className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                                    country === "Others" ? "text-primary font-bold border-t border-white/10" : "text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                                  }`}
                                >
                                  {country === "Others" ? "✦ Others (specify below)" : country}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        {/* Others custom country input */}
                        {selectedCountry === "Others" && (
                          <input
                            type="text"
                            value={customCountry}
                            onChange={(e) => { setCustomCountry(e.target.value); setActorLocation(buildLocation("Others", selectedState, e.target.value, customState)); }}
                            placeholder="Type your country..."
                            className="w-full bg-surface border border-primary/40 rounded-lg py-2 px-4 text-sm text-on-surface focus:border-primary outline-none animate-fade-in"
                          />
                        )}
                      </div>

                      {/* State Dropdown (shows when country is selected) */}
                      {selectedCountry && (
                        <div className="space-y-1">
                          <p className="text-[10px] text-on-surface-variant/60 uppercase tracking-widest">State / Province</p>
                          <div className="relative">
                            <input
                              type="text"
                              value={stateSearch ?? selectedState}
                              onChange={(e) => { setStateSearch(e.target.value); setShowStateDropdown(true); }}
                              onFocus={() => { setStateSearch(selectedState); setShowStateDropdown(true); }}
                              onBlur={() => setTimeout(() => setShowStateDropdown(false), 150)}
                              placeholder="Search state / province..."
                              className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                            />
                            {showStateDropdown && filteredStateOptions.length > 0 && (
                              <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-48 overflow-y-auto">
                                {filteredStateOptions.map((state) => (
                                  <button key={state} type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setSelectedState(state);
                                      setCustomState("");
                                      setStateSearch(null);
                                      setShowStateDropdown(false);
                                      setActorLocation(buildLocation(selectedCountry, state, customCountry, ""));
                                    }}
                                    className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                                      state === "Others" ? "text-primary font-bold border-t border-white/10" : "text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                                    }`}
                                  >
                                    {state === "Others" ? "✦ Others (specify below)" : state}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          {/* Others custom state input */}
                          {selectedState === "Others" && (
                            <input
                              type="text"
                              value={customState}
                              onChange={(e) => { setCustomState(e.target.value); setActorLocation(buildLocation(selectedCountry, "Others", customCountry, e.target.value)); }}
                              placeholder="Type your state / province..."
                              className="w-full bg-surface border border-primary/40 rounded-lg py-2 px-4 text-sm text-on-surface focus:border-primary outline-none animate-fade-in"
                            />
                          )}
                        </div>
                      )}

                      {/* Live preview of stored location */}
                      {actorLocation && (
                        <p className="text-[11px] text-primary/80 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px]">location_on</span>
                          Saves as: <strong>{actorLocation}</strong>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="actorEmail" className="font-label-caps text-label-caps text-on-surface-variant block" required>Contact Email</FieldLabel>
                    <input
                      id="actorEmail"
                      type="email"
                      value={actorEmail}
                      onChange={(e) => setActorEmail(e.target.value)}
                      placeholder="actor@example.com"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                    <FieldError name="actorEmail" message={fieldErrors.actorEmail} />
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="bio" className="font-label-caps text-label-caps text-on-surface-variant block">Short Bio</FieldLabel>
                    <textarea
                      id="bio"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none min-h-[100px]"
                    />
                    <FieldError name="bio" message={fieldErrors.bio} />
                  </div>
                </div>
              )}

              {/* MODAL: SKILLS & LANGUAGES */}
              {activeModal === "skills" && (
                <div className="space-y-6">
                  {/* Languages Selector — Searchable Dropdown */}
                  <div className="space-y-2">
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block" required>Languages Spoken</FieldLabel>
                    <FieldError name="selectedLanguages" message={fieldErrors.selectedLanguages} />
                    {/* Selected pills */}
                    {selectedLanguages.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {selectedLanguages.map((lang) => (
                          <span key={lang} className="flex items-center gap-1 bg-primary/20 border border-primary text-primary px-2.5 py-1 rounded-full text-xs font-bold">
                            {lang}
                            <button type="button" onClick={() => toggleLanguage(lang)} className="hover:text-error transition-colors">
                              <span className="material-symbols-outlined text-[13px] leading-none">close</span>
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    {/* Searchable input */}
                    <div className="relative">
                      <input
                        type="text"
                        value={langSearch}
                        onChange={(e) => { setLangSearch(e.target.value); setShowLangDropdown(true); }}
                        onFocus={() => setShowLangDropdown(true)}
                        onBlur={() => setTimeout(() => setShowLangDropdown(false), 150)}
                        placeholder="Search and add a language..."
                        className="w-full bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary focus:outline-none transition-all"
                      />
                      {showLangDropdown && filteredLangOptions.length > 0 && (
                        <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-surface-container border border-white/10 rounded-lg shadow-2xl max-h-44 overflow-y-auto">
                          {filteredLangOptions.slice(0, 50).map((lang) => (
                            <button
                              key={lang} type="button"
                              onMouseDown={(e) => { e.preventDefault(); toggleLanguage(lang); setLangSearch(""); setShowLangDropdown(false); }}
                              className="w-full text-left px-3 py-2 text-xs text-on-surface-variant hover:bg-primary/10 hover:text-primary transition-colors"
                            >
                              {lang}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Skills Selector (Pills Layout) */}
                  <div className="space-y-2 border-t border-white/5 pt-4">
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block" required>Specialized Skills / Acting Styles</FieldLabel>
                    <FieldError name="selectedSkills" message={fieldErrors.selectedSkills} />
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

                    {/* Custom / added skills — shown as removable pills */}
                    {selectedSkills.filter((s) => !skillPresets.includes(s)).length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {selectedSkills
                          .filter((s) => !skillPresets.includes(s))
                          .map((skill) => (
                            <span
                              key={skill}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-label-caps border bg-primary/15 border-primary/50 text-primary"
                            >
                              {skill}
                              <button
                                type="button"
                                onClick={() => setSelectedSkills((prev) => prev.filter((s) => s !== skill))}
                                className="text-primary/70 hover:text-error transition-colors leading-none"
                                title="Remove skill"
                              >
                                ✕
                              </button>
                            </span>
                          ))}
                      </div>
                    )}

                    {/* Add custom Skill */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customSkill}
                        onChange={(e) => setCustomSkill(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomSkill(); } }}
                        placeholder="Add custom acting skill..."
                        className="flex-1 bg-surface border border-white/10 rounded-lg py-2 px-3 text-xs text-on-surface focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={addCustomSkill}
                        className="px-4 py-2 bg-primary text-[#0F1115] hover:bg-primary-container font-button-text text-xs font-bold rounded-lg cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Other professional parameters */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-white/5 pt-4">
                    <div className="space-y-1.5">
                      <FieldLabel htmlFor="actorExperience" className="font-label-caps text-label-caps text-on-surface-variant block" required>Experience (Years)</FieldLabel>
                      <input
                      id="actorExperience"
                        type="number"
                        value={actorExperience}
                        onChange={(e) => setActorExperience(e.target.value)}
                        min="0"
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      />
                      <FieldError name="actorExperience" message={fieldErrors.actorExperience} />
                    </div>

                    <div className="space-y-1.5">
                      <FieldLabel htmlFor="actorType" className="font-label-caps text-label-caps text-on-surface-variant block" required>Actor Type</FieldLabel>
                      <select
                      id="actorType"
                        value={actorType}
                        onChange={(e) => setActorType(e.target.value)}
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                      >
                        <option value="Film" className="bg-surface-container">Film</option>
                        <option value="TV" className="bg-surface-container">TV</option>
                        <option value="Web" className="bg-surface-container">Web</option>
                        <option value="Theatre / Stage" className="bg-surface-container">Theatre / Stage</option>
                      </select>
                      <FieldError name="actorType" message={fieldErrors.actorType} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="availabilityStatus" className="font-label-caps text-label-caps text-on-surface-variant block" required>Availability Status</FieldLabel>
                    <select
                      id="availabilityStatus"
                      value={availabilityStatus}
                      onChange={(e) => setAvailabilityStatus(e.target.value)}
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none cursor-pointer text-on-surface"
                    >
                      <option value="available" className="bg-surface-container">Available</option>
                      <option value="busy" className="bg-surface-container">On Project</option>
                      <option value="unavailable" className="bg-surface-container">Unavailable</option>
                    </select>
                    <FieldError name="availabilityStatus" message={fieldErrors.availabilityStatus} />
                  </div>
                </div>
              )}

              {/* MODAL: PHYSICAL STATS */}
              {activeModal === "physical" && (
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="actorHeight" className="font-label-caps text-label-caps text-on-surface-variant block" required>Height (cm)</FieldLabel>
                    <input
                      id="actorHeight"
                      type="number"
                      value={actorHeight}
                      onChange={(e) => setActorHeight(e.target.value)}
                      placeholder="e.g. 178"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                    <FieldError name="actorHeight" message={fieldErrors.actorHeight} />
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="actorWeight" className="font-label-caps text-label-caps text-on-surface-variant block" required>Weight (e.g. 70kg)</FieldLabel>
                    <input
                      id="actorWeight"
                      type="text"
                      value={actorWeight}
                      onChange={(e) => setActorWeight(e.target.value)}
                      placeholder="e.g. 68kg"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                    <FieldError name="actorWeight" message={fieldErrors.actorWeight} />
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Skin Tone</FieldLabel>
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
                      <>
                        <input
                          type="text"
                          value={customSkinTone}
                          onChange={(e) => setCustomSkinTone(e.target.value)}
                          placeholder="Enter skin tone description"
                          className={"mt-2 w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none" + invalidRing(fieldErrors.customSkinTone)}
                          required
                          {...fieldStateProps("customSkinTone", fieldErrors.customSkinTone)}
                        />
                        <FieldError name="customSkinTone" message={fieldErrors.customSkinTone} />
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* MODAL: MEDIA PORTFOLIO (Pro Gated) */}
              {activeModal === "media" && (
                <div className="space-y-6">
                  {/* Avatar upload */}
                  <div className="space-y-3">
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Profile Photo (Pro)</FieldLabel>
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
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Title Card / Cover Photo (Pro)</FieldLabel>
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
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Portfolio Gallery (Pro)</FieldLabel>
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
                    <FieldLabel htmlFor="showreelUrl" className="font-label-caps text-label-caps text-on-surface-variant block">Showreel Video Link (Pro)</FieldLabel>
                    <input
                      id="showreelUrl"
                      type="url"
                      value={showreelUrl}
                      onChange={(e) => setShowreelUrl(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      className="w-full bg-surface border border-white/10 rounded-lg py-2 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                    <FieldError name="showreelUrl" message={fieldErrors.showreelUrl} />
                  </div>
                </div>
              )}

              {/* MODAL: PREVIOUS WORK (Pro Gated) */}
              {activeModal === "work" && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Previous Work / IMDb URLs (Pro)</FieldLabel>
                    <FieldError name="previousWorkLinks" message={fieldErrors.previousWorkLinks} />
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
                      <FieldLabel htmlFor="instagramLink" className="font-label-caps text-label-caps text-on-surface-variant block">Instagram URL</FieldLabel>
                      <input
                      id="instagramLink"
                        type="url"
                        value={instagramLink}
                        onChange={(e) => setInstagramLink(e.target.value)}
                        placeholder="https://instagram.com/..."
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      />
                      <FieldError name="instagramLink" message={fieldErrors.instagramLink} />
                    </div>

                    <div className="space-y-1.5">
                      <FieldLabel htmlFor="twitterLink" className="font-label-caps text-label-caps text-on-surface-variant block">Twitter URL</FieldLabel>
                      <input
                      id="twitterLink"
                        type="url"
                        value={twitterLink}
                        onChange={(e) => setTwitterLink(e.target.value)}
                        placeholder="https://twitter.com/..."
                        className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      />
                      <FieldError name="twitterLink" message={fieldErrors.twitterLink} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="imdbLink" className="font-label-caps text-label-caps text-on-surface-variant block">IMDb Artist Profile URL</FieldLabel>
                    <input
                      id="imdbLink"
                      type="url"
                      value={imdbLink}
                      onChange={(e) => setImdbLink(e.target.value)}
                      placeholder="https://imdb.com/name/nm..."
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                    />
                    <FieldError name="imdbLink" message={fieldErrors.imdbLink} />
                  </div>

                  {/* Awards block */}
                  <div className="space-y-3 border-t border-white/5 pt-4">
                    <FieldLabel className="font-label-caps text-label-caps text-on-surface-variant block">Awards & Achievements</FieldLabel>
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
                    <FieldLabel htmlFor="deploymentName" className="font-label-caps text-label-caps text-on-surface-variant block">Deployment Name</FieldLabel>
                    <input
                      id="deploymentName"
                      type="text"
                      value={deploymentName}
                      onChange={(e) => setDeploymentName(e.target.value)}
                      placeholder="e.g. My Custom Portfolio Website"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                    <FieldError name="deploymentName" message={fieldErrors.deploymentName} />
                  </div>

                  <div className="space-y-1.5">
                    <FieldLabel htmlFor="deploymentUrl" className="font-label-caps text-label-caps text-on-surface-variant block">Deployment Domain / URL</FieldLabel>
                    <input
                      id="deploymentUrl"
                      type="url"
                      value={deploymentUrl}
                      onChange={(e) => setDeploymentUrl(e.target.value)}
                      placeholder="https://mycustomportfolio.com"
                      className="w-full bg-surface border border-white/10 rounded-lg py-2.5 px-4 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
                      required
                    />
                    <FieldError name="deploymentUrl" message={fieldErrors.deploymentUrl} />
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    <div className="flex items-start gap-3 bg-surface p-4 rounded-xl border border-white/10">
                      <span className="material-symbols-outlined text-primary text-lg shrink-0 mt-0.5">
                        info
                      </span>
                      <p className="text-xs text-on-surface-variant/80 leading-relaxed">
                        When you add a link here, a <strong className="text-primary">&ldquo;View Portfolio&rdquo;</strong> button will automatically appear on your public profile, allowing visitors to open and explore your external site.
                      </p>
                    </div>
                  </div>
                </div>
              )}


              {/* Modal Footer Actions */}
              <div className="flex justify-end gap-3 border-t border-white/5 pt-4 mt-6">
                <button
                  type="button"
                  onClick={handleCancelModal}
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
      {/* ======================== DELETE CONFIRMATION MODAL ======================== */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="bg-[#1C1F26] border border-error/30 rounded-2xl shadow-2xl max-w-md w-full p-8 animate-fade-in">
            {/* Icon */}
            <div className="w-14 h-14 rounded-full bg-error/10 border border-error/20 flex items-center justify-center mx-auto mb-6">
              <span className="material-symbols-outlined text-error text-[32px]">delete_forever</span>
            </div>

            {/* Heading */}
            <h2 className="text-center font-headline-sm text-headline-sm text-on-surface font-bold mb-2">
              Delete your portfolio?
            </h2>
            <p className="text-center text-sm text-on-surface-variant mb-6 leading-relaxed">
              This permanently removes your public talent profile and everything on it. Your <span className="font-semibold text-on-surface">account, campaigns and contribution history are not affected</span>, and you can create a new portfolio at any time.
            </p>

            {/* What gets deleted */}
            <div className="bg-error/5 border border-error/15 rounded-lg p-4 mb-6 space-y-1.5">
              <p className="text-[11px] font-label-caps text-error uppercase mb-2">What will be deleted</p>
              {[
                "Your casting profile & bio",
                "All portfolio photos & headshots",
                "Skills, languages & physical stats",
                "Social links, IMDb & awards",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-xs text-on-surface-variant">
                  <span className="material-symbols-outlined text-error text-[14px]">close</span>
                  {item}
                </div>
              ))}
              <div className="flex items-center gap-2 text-xs text-primary mt-2 border-t border-white/5 pt-2">
                <span className="material-symbols-outlined text-primary text-[14px]">check_circle</span>
                Your account is kept — you can create a new portfolio at any time
              </div>
            </div>

            {/* Error if any */}
            {error && (
              <div className="mb-4 p-3 bg-error/10 border border-error/30 text-error text-xs rounded-lg">
                {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-3">
              <button
                onClick={handleDeleteProfile}
                disabled={deletingProfile}
                className="w-full bg-error hover:bg-error-container text-white font-button-text text-button-text py-3 rounded-lg font-bold transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">delete_forever</span>
                {deletingProfile ? "Deleting…" : "Delete Portfolio"}
              </button>
              <button
                onClick={() => { setShowDeleteConfirm(false); setError(""); }}
                disabled={deletingProfile}
                className="w-full border border-white/10 hover:border-white/20 text-on-surface-variant hover:text-on-surface font-button-text text-button-text py-3 rounded-lg transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
