require("dotenv").config();
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const twilio = require("twilio");
const Stripe = require("stripe");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Supabase Admin Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("CRITICAL: Supabase environment variables are missing!");
}
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Initialize Twilio Client
const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
const twilioWhatsAppNumber = process.env.TWILIO_WHATSAPP_NUMBER || "whatsapp:+14155238886";

let twilioClient;
if (twilioAccountSid && twilioAuthToken) {
  twilioClient = twilio(twilioAccountSid, twilioAuthToken);
} else {
  console.warn("WARNING: Twilio credentials are missing. Running in development/mock mode.");
}

// Initialize Stripe Client
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

let stripe;
if (stripeSecretKey && !stripeSecretKey.includes("REPLACE")) {
  stripe = new Stripe(stripeSecretKey);
  console.log("Stripe initialized in", stripeSecretKey.startsWith("sk_test") ? "TEST" : "LIVE", "mode.");
} else {
  console.warn("WARNING: Stripe credentials missing or placeholder. Payment endpoints disabled.");
}

// Helper: Generate a deterministic password based on phone number and server secret
function getDeterministicPassword(phone) {
  const secret = process.env.SERVER_SECRET || "fallback_default_secret_dont_use_in_prod";
  return crypto.createHmac("sha256", secret).update(phone).digest("hex");
}

// Endpoint: Send OTP to WhatsApp
app.post("/api/auth/send-otp", async (req, res) => {
  const { phone, isRegistering, email } = req.body;

  if (!phone) {
    return res.status(400).json({ error: "Phone number is required." });
  }

  // Format: Ensure it has country code prefix
  const cleanPhone = phone.trim().replace(/\s+/g, "");
  if (!cleanPhone.startsWith("+")) {
    return res.status(400).json({ error: "Phone number must include country code (e.g., +91...)." });
  }

  try {
    // 1. Validate based on registration flow
    if (isRegistering) {
      if (!email) {
        return res.status(400).json({ error: "Email address is required for registration." });
      }

      const cleanEmail = email.trim().toLowerCase();

      // Check if phone number is already registered
      const { data: phoneProfile, error: phoneProfileError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("phone", cleanPhone)
        .maybeSingle();

      if (phoneProfileError) {
        console.error("Database phone check error:", phoneProfileError);
        return res.status(500).json({ error: "Database verification failed." });
      }

      if (phoneProfile) {
        return res.status(400).json({ error: "This phone number is already registered. Please sign in instead." });
      }

      // Check if email is already registered
      const { data: emailProfile, error: emailProfileError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", cleanEmail)
        .maybeSingle();

      if (emailProfileError) {
        console.error("Database email check error:", emailProfileError);
        return res.status(500).json({ error: "Database verification failed." });
      }

      if (emailProfile) {
        return res.status(400).json({ error: "This email address is already registered." });
      }

      // Clean up orphaned auth users (users in auth.users but not in profiles)
      try {
        const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        if (listError) {
          console.error("Error listing users for cleanup:", listError);
        } else if (users) {
          const orphanedUser = users.find(u => u.phone === cleanPhone || u.email === cleanEmail);
          if (orphanedUser) {
            // Check if profile exists
            const { data: profile } = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("id", orphanedUser.id)
              .maybeSingle();

            if (!profile) {
              console.log(`Found orphaned auth user ${orphanedUser.id} with phone ${cleanPhone} / email ${cleanEmail}. Deleting...`);
              const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(orphanedUser.id);
              if (deleteError) {
                console.error("Error deleting orphaned auth user:", deleteError);
              } else {
                console.log(`Successfully deleted orphaned user ${orphanedUser.id}`);
              }
            }
          }
        }
      } catch (cleanupErr) {
        console.error("Orphaned user cleanup failed:", cleanupErr);
      }
    } else {
      // Sign In Flow: Verify the user is registered
      const { data: profile, error: profileCheckError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("phone", cleanPhone)
        .maybeSingle();

      if (profileCheckError) {
        console.error("Database profile check error:", profileCheckError);
        return res.status(500).json({ error: "Database verification failed." });
      }

      if (!profile) {
        return res.status(400).json({ error: "This phone number is not registered. Please register first." });
      }
    }

    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes validity

    // 2. Look up user_id for this phone (NULL for new registrations — profile not created yet)
    let linkedUserId = null;
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", cleanPhone)
      .maybeSingle();
    if (existingProfile) linkedUserId = existingProfile.id;

    // 3. Delete any existing OTP for this phone, then insert a fresh one
    //    (avoids needing a unique constraint on phone for upsert onConflict)
    await supabaseAdmin
      .from("whatsapp_otps")
      .delete()
      .eq("phone", cleanPhone);

    const { error: dbError } = await supabaseAdmin
      .from("whatsapp_otps")
      .insert({
        phone: cleanPhone,
        code: code,
        expires_at: expiresAt,
        verified: false,
        user_id: linkedUserId  // NULL for new registrations; set for sign-in
      });

    if (dbError) {
      console.error("Database insert error:", dbError);
      return res.status(500).json({ error: "Failed to generate OTP record." });
    }

    // 3. Send via Twilio WhatsApp Sandbox
    if (twilioClient) {
      try {
        await twilioClient.messages.create({
          body: `Your verification code is: ${code}`,
          from: twilioWhatsAppNumber,
          to: `whatsapp:${cleanPhone}`
        });
        console.log(`OTP ${code} sent to ${cleanPhone}`);
      } catch (twilioError) {
        console.error("Twilio send error:", twilioError);
        return res.status(500).json({ 
          error: "Failed to send WhatsApp message. Ensure you have opted in to the Twilio Sandbox.", 
          details: twilioError.message 
        });
      }
    } else {
      // Dev mode fallback
      console.log(`[MOCK MODE] Send WhatsApp OTP: ${code} to ${cleanPhone}`);
    }

    return res.json({ 
      success: true, 
      message: twilioClient 
        ? "OTP sent successfully to WhatsApp." 
        : `[MOCK MODE] OTP sent. Code: ${code} (Check server logs)` 
    });
  } catch (err) {
    console.error("Unexpected error in send-otp:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// Endpoint: Verify OTP and Register/Login
app.post("/api/auth/verify-otp", async (req, res) => {
  const { phone, otp, fullName, email, role, isRegistering } = req.body;

  if (!phone || !otp) {
    return res.status(400).json({ error: "Phone number and OTP code are required." });
  }

  const cleanPhone = phone.trim().replace(/\s+/g, "");

  try {
    // 1. Verify OTP in Supabase database
    const { data: otpData, error: otpError } = await supabaseAdmin
      .from("whatsapp_otps")
      .select("*")
      .eq("phone", cleanPhone)
      .eq("code", otp)
      .eq("verified", false)
      .gt("expires_at", new Date().toISOString())
      .limit(1);

    if (otpError) {
      console.error("Database query error:", otpError);
      return res.status(500).json({ error: "Failed to verify OTP." });
    }

    if (!otpData || otpData.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    const matchedOtp = otpData[0];

    // Mark OTP as verified (using phone as the unique key)
    await supabaseAdmin
      .from("whatsapp_otps")
      .update({ verified: true })
      .eq("phone", cleanPhone);

    // 2. Determine if user exists in profiles
    const { data: profile, error: profileCheckError } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (profileCheckError) {
      console.error("Profile check error:", profileCheckError);
      return res.status(500).json({ error: "Profile verification failed." });
    }

    const deterministicPassword = getDeterministicPassword(cleanPhone);

    // 3. User Registration Flow
    if (isRegistering) {
      if (profile) {
        return res.status(400).json({ error: "This phone number is already registered. Please sign in instead." });
      }

      if (!fullName || !email || !role) {
        return res.status(400).json({ error: "Full Name, Email, and Role are required for registration." });
      }

      // Check if email is already taken
      const { data: emailProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (emailProfile) {
        return res.status(400).json({ error: "This email address is already registered." });
      }

      // Create auth user
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: email.trim().toLowerCase(),
        email_confirm: true,
        phone: cleanPhone,
        phone_confirm: true,
        password: deterministicPassword,
        user_metadata: { full_name: fullName }
      });

      if (authError) {
        console.error("Auth creation error:", authError);
        return res.status(400).json({ error: authError.message });
      }

      // Insert profile details
      const { error: profileInsertError } = await supabaseAdmin
        .from("profiles")
        .insert({
          id: authData.user.id,
          full_name: fullName,
          email: email.trim().toLowerCase(),
          phone: cleanPhone,
          role: role
        });

      if (profileInsertError) {
        console.error("Profile insert error:", profileInsertError);
        // Clean up created user to prevent orphaned auth records
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
        return res.status(500).json({ error: "Failed to create user profile database record." });
      }

      // Sign in the user to obtain session
      const { data: sessionData, error: sessionError } = await supabaseAdmin.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: deterministicPassword
      });

      if (sessionError) {
        console.error("Sign in error post-registration:", sessionError);
        return res.status(500).json({ error: "Failed to sign in after registration." });
      }

      return res.json({
        success: true,
        session: sessionData.session,
        profile: {
          id: authData.user.id,
          full_name: fullName,
          email: email,
          phone: cleanPhone,
          role: role
        }
      });
    } 
    
    // 4. User Login Flow
    else {
      if (!profile) {
        return res.status(400).json({ error: "This phone number is not registered. Please register first." });
      }

      // Sign in the user
      const { data: sessionData, error: sessionError } = await supabaseAdmin.auth.signInWithPassword({
        email: profile.email,
        password: deterministicPassword
      });

      if (sessionError) {
        console.error("Sign in error:", sessionError);
        return res.status(400).json({ error: "Failed to sign in. Please try again." });
      }

      return res.json({
        success: true,
        session: sessionData.session,
        profile: profile
      });
    }

  } catch (err) {
    console.error("Unexpected error in verify-otp:", err);
    return res.status(500).json({ error: "An unexpected error occurred during verification." });
  }
});

// Endpoint: Delete Creator Profile (actor_profiles only — does NOT delete login account)
app.post("/api/auth/delete-account", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized. No session token provided." });
  }

  const accessToken = authHeader.split(" ")[1];

  try {
    // 1. Verify the token and get the user
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(accessToken);
    if (userError || !user) {
      return res.status(401).json({ error: "Invalid or expired session token." });
    }

    const userId = user.id;
    console.log(`Deleting actor_profiles + storage for user: ${userId}`);

    // 2. Helper: delete all files in a given storage folder
    const clearBucketFolder = async (bucket, folderPath) => {
      try {
        const { data: files, error: listErr } = await supabaseAdmin.storage
          .from(bucket)
          .list(folderPath);

        if (listErr) {
          console.error(`Error listing files in ${bucket}/${folderPath}:`, listErr.message);
          return;
        }

        if (files && files.length > 0) {
          const filePaths = files.map((f) => `${folderPath}/${f.name}`);
          const { error: removeErr } = await supabaseAdmin.storage
            .from(bucket)
            .remove(filePaths);

          if (removeErr) {
            console.error(`Error removing files from ${bucket}/${folderPath}:`, removeErr.message);
          } else {
            console.log(`Deleted ${filePaths.length} file(s) from ${bucket}/${folderPath}`);
          }
        } else {
          console.log(`No files found in ${bucket}/${folderPath}`);
        }
      } catch (err) {
        console.error(`Unexpected error clearing ${bucket}/${folderPath}:`, err.message);
      }
    };

    // 3. Fetch the user's phone from profiles (needed to delete their OTP records)
    const { data: profileData } = await supabaseAdmin
      .from("profiles")
      .select("phone")
      .eq("id", userId)
      .maybeSingle();

    // 4. Delete whatsapp_otps for this user's phone number
    if (profileData?.phone) {
      const { error: otpDeleteErr } = await supabaseAdmin
        .from("whatsapp_otps")
        .delete()
        .eq("phone", profileData.phone);
      if (otpDeleteErr) {
        console.error("whatsapp_otps delete error:", otpDeleteErr.message);
      } else {
        console.log(`Deleted whatsapp_otps for phone: ${profileData.phone}`);
      }
    }

    // 4b. Delete actor_payout_details for this user profile
    const { error: payoutDeleteErr } = await supabaseAdmin
      .from("actor_payout_details")
      .delete()
      .eq("profile_id", userId);
    if (payoutDeleteErr) {
      console.error("actor_payout_details delete error:", payoutDeleteErr.message);
    } else {
      console.log(`Deleted actor_payout_details for user: ${userId}`);
    }


    // 5. Delete ALL images from the actor-photos bucket for this user
    //    Structure: actor-photos/{userId}/profile/*, title-card/*, portfolio/*
    //    Strategy: list the root {userId}/ folder → discover all subfolders → remove all files
    const BUCKET = "actor-photos";

    const deleteAllUserFiles = async () => {
      try {
        // Step A: list the root to get all subfolders (profile, title-card, portfolio, etc.)
        const { data: rootItems, error: rootErr } = await supabaseAdmin.storage
          .from(BUCKET)
          .list(userId);

        if (rootErr) {
          console.error("Error listing root storage folder:", rootErr.message);
          return;
        }

        if (!rootItems || rootItems.length === 0) {
          console.log(`No storage files found for user: ${userId}`);
          return;
        }

        // Separate plain files (rare) from subfolders
        const files = rootItems.filter((item) => item.metadata); // files have metadata
        const folders = rootItems.filter((item) => !item.metadata); // folders don't

        // Step B: remove any files directly in the root {userId}/ folder
        if (files.length > 0) {
          const filePaths = files.map((f) => `${userId}/${f.name}`);
          await supabaseAdmin.storage.from(BUCKET).remove(filePaths);
          console.log(`Removed ${filePaths.length} root-level file(s) for user ${userId}`);
        }

        // Step C: for each subfolder, list and remove all files
        for (const folder of folders) {
          const folderPath = `${userId}/${folder.name}`;
          const { data: subFiles, error: subErr } = await supabaseAdmin.storage
            .from(BUCKET)
            .list(folderPath);

          if (subErr) {
            console.error(`Error listing ${BUCKET}/${folderPath}:`, subErr.message);
            continue;
          }

          if (subFiles && subFiles.length > 0) {
            const subPaths = subFiles.map((f) => `${folderPath}/${f.name}`);
            const { error: removeErr } = await supabaseAdmin.storage
              .from(BUCKET)
              .remove(subPaths);

            if (removeErr) {
              console.error(`Error removing files from ${BUCKET}/${folderPath}:`, removeErr.message);
            } else {
              console.log(`Removed ${subPaths.length} file(s) from ${BUCKET}/${folderPath}`);
            }
          }
        }
      } catch (err) {
        console.error("Unexpected error deleting user storage:", err.message);
      }
    };

    await deleteAllUserFiles();

    // 4. Delete ONLY the actor_profiles row (bypasses RLS with service role)
    //    The profiles table (login account) and auth user are kept intact
    const { error: actorDeleteErr } = await supabaseAdmin
      .from("actor_profiles")
      .delete()
      .eq("user_id", userId);

    if (actorDeleteErr) {
      console.error("actor_profiles delete error:", actorDeleteErr);
      return res.status(500).json({ error: "Failed to delete creator profile." });
    }

    console.log(`Creator profile + all storage files deleted for user: ${userId} — login account kept intact.`);
    return res.json({ success: true, message: "Creator profile and all images deleted. Your account is still active." });

  } catch (err) {
    console.error("Unexpected error in delete-account:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// Endpoint: Initialize subscriber's storage folders on both buckets
// Called right after subscription payment is confirmed.
// Uploads a tiny .keep file under {userId}/ in each bucket so the folder
// is pre-created — no delay on the subscriber's first real upload.
app.post("/api/storage/init-user", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const accessToken = authHeader.split(" ")[1];

  try {
    // Verify token
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(accessToken);
    if (userError || !user) {
      return res.status(401).json({ error: "Invalid or expired session token." });
    }

    const userId = user.id;
    console.log(`Initializing storage folders for subscriber: ${userId}`);

    // A tiny placeholder buffer (1 byte) — marks the folder as "ready"
    const placeholder = Buffer.from(".");

    // Pre-create all three subfolders in actor-photos bucket:
    //   {userId}/profile/.keep
    //   {userId}/title-card/.keep
    //   {userId}/portfolio/.keep
    const subfolders = ["profile", "title-card", "portfolio"];
    const results = await Promise.allSettled(
      subfolders.map(async (subfolder) => {
        const keepPath = `${userId}/${subfolder}/.keep`;
        const { error } = await supabaseAdmin.storage
          .from("actor-photos")
          .upload(keepPath, placeholder, { upsert: true, contentType: "text/plain" });
        if (error) {
          console.error(`Error initializing actor-photos/${keepPath}:`, error.message);
        } else {
          console.log(`actor-photos/${keepPath} initialized`);
        }
      })
    );

    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length > 0) {
      console.warn(`${failed.length} subfolder(s) failed to initialize.`);
    }

    return res.json({
      success: true,
      message: "Storage folders initialized for subscriber.",
    });

  } catch (err) {
    console.error("Unexpected error in init-user storage:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// ─────────────────────────────────────────────
// Endpoint: Record a confirmed payment / donation
// POST /api/payments/record
// ─────────────────────────────────────────────
app.post("/api/payments/record", async (req, res) => {
  try {
    const {
      campaignId,
      donorName,
      donorEmail,
      donorCountry,
      donorState,
      donorCity,
      amount,
      currency = "INR",
      anonymous = false,
      supporterMessage = "",
      gatewayPaymentId = null,
      gatewayOrderId = null,
      gatewayTransactionId = null,
      paymentGateway = "simulated",
    } = req.body;

    // --- Validation ---
    if (!campaignId) return res.status(400).json({ error: "campaignId is required." });
    if (!amount || isNaN(Number(amount)) || Number(amount) < 1) {
      return res.status(400).json({ error: "amount must be a positive number." });
    }
    if (!donorName || !donorName.trim()) {
      return res.status(400).json({ error: "donorName is required." });
    }

    const numericAmount = Math.round(Number(amount) * 100) / 100;

    // --- Fetch campaign to get creator_id ---
    const { data: campaign, error: campaignErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, creator_id, raised_amount, backers_count")
      .eq("id", campaignId)
      .maybeSingle();

    if (campaignErr || !campaign) {
      return res.status(404).json({ error: "Campaign not found." });
    }

    // --- Get donor_id from JWT (optional — guest donations allowed) ---
    let donorId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      if (user) donorId = user.id;
    }

    // --- Calculate financials (1% platform fee) ---
    const PLATFORM_FEE_PERCENT = 0.01;
    const platformFee = Math.round(numericAmount * PLATFORM_FEE_PERCENT * 100) / 100;
    const amountToCreator = Math.round((numericAmount - platformFee) * 100) / 100;

    // --- Insert payment record ---
    const { data: payment, error: insertErr } = await supabaseAdmin
      .from("payments")
      .insert({
        campaign_id:            campaignId,
        creator_id:             campaign.creator_id,
        donor_id:               donorId,
        donor_name:             anonymous ? "Anonymous" : donorName.trim(),
        donor_email:            donorEmail?.trim() || null,
        donor_country:          donorCountry?.trim() || null,
        donor_state:            donorState?.trim() || null,
        donor_city:             donorCity?.trim() || null,
        amount:                 numericAmount,
        platform_fee:           platformFee,
        amount_to_creator:      amountToCreator,
        currency,
        payment_gateway:        paymentGateway,
        gateway_payment_id:     gatewayPaymentId,
        gateway_order_id:       gatewayOrderId,
        gateway_transaction_id: gatewayTransactionId,
        status:                 "success",
        anonymous,
        supporter_message:      supporterMessage?.trim() || null,
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Payment insert error:", insertErr);
      return res.status(500).json({ error: "Failed to record payment. " + insertErr.message });
    }

    // --- Update campaign raised_amount and backers_count ---
    const newRaised  = (Number(campaign.raised_amount)  || 0) + numericAmount;
    const newBackers = (Number(campaign.backers_count)  || 0) + 1;

    const { error: updateErr } = await supabaseAdmin
      .from("campaigns")
      .update({ raised_amount: newRaised, backers_count: newBackers })
      .eq("id", campaignId);

    if (updateErr) {
      // Non-fatal — payment is recorded; log and continue
      console.error("Failed to update campaign stats:", updateErr.message);
    }

    return res.status(200).json({ success: true, paymentId: payment.id, amountToCreator, platformFee });

  } catch (err) {
    console.error("Unexpected error in /api/payments/record:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DIAGNOSTIC HEALTH CHECK (safe to remove after debugging)
// Visit: GET https://25-k-project.vercel.app/api/health
// ─────────────────────────────────────────────────────────────────────────────
app.get("/api/health", async (req, res) => {
  const envCheck = {
    SUPABASE_URL:              !!process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    STRIPE_PUBLISHABLE_KEY:    !!process.env.STRIPE_PUBLISHABLE_KEY && !process.env.STRIPE_PUBLISHABLE_KEY.includes("REPLACE"),
    STRIPE_SECRET_KEY:         !!process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes("REPLACE"),
    STRIPE_WEBHOOK_SECRET:     !!process.env.STRIPE_WEBHOOK_SECRET && !process.env.STRIPE_WEBHOOK_SECRET.includes("REPLACE"),
    supabaseUrl_prefix:        process.env.SUPABASE_URL?.slice(0, 30) || "NOT SET",
  };

  // Try fetching 3 campaigns to verify Supabase connectivity
  let dbCheck = { ok: false, count: 0, error: null, sample_ids: [] };
  try {
    const { data, error } = await supabaseAdmin
      .from("campaigns")
      .select("id")
      .limit(3);
    if (error) {
      dbCheck = { ok: false, count: 0, error: error.message, sample_ids: [] };
    } else {
      dbCheck = { ok: true, count: data?.length || 0, error: null, sample_ids: data?.map(c => c.id) || [] };
    }
  } catch (e) {
    dbCheck = { ok: false, count: 0, error: e.message, sample_ids: [] };
  }

  return res.status(200).json({
    status: "backend running",
    stripe_initialized: !!stripe,
    env: envCheck,
    database: dbCheck,
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// STRIPE PAYMENT ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

// ── Endpoint 1: Create Stripe Checkout Session for Campaign Backing ───────────
app.post(["/api/payments/stripe/create-checkout-session", "/api/payments/razorpay/create-order"], async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured. Add Stripe credentials." });
  }

  try {
    const {
      campaignId,
      amount,           // in INR (rupees)
      donorName,
      donorEmail,
      donorCountry,
      donorState,
      donorCity,
      anonymous = false,
      supporterMessage = "",
      currency = "INR",
      origin: clientOrigin,
    } = req.body;

    // ── Validation ──
    if (!campaignId) return res.status(400).json({ error: "campaignId is required." });
    if (!amount || isNaN(Number(amount)) || Number(amount) < 1) {
      return res.status(400).json({ error: "amount must be at least ₹1." });
    }
    if (!donorName || !donorName.trim()) {
      return res.status(400).json({ error: "donorName is required." });
    }

    const numericAmount = Math.round(Number(amount) * 100) / 100;

    // ── Validate campaign exists and is accepting donations ──
    const { data: campaign, error: campaignErr } = await supabaseAdmin
      .from("campaigns")
      .select("*")
      .eq("id", campaignId)
      .maybeSingle();

    if (campaignErr) {
      console.error("Campaign query error:", campaignErr);
      return res.status(500).json({
        error: "Database error while looking up campaign.",
        detail: campaignErr.message,
      });
    }
    if (!campaign) {
      return res.status(404).json({ error: "Campaign not found. Check the campaign ID." });
    }
    if (campaign.status === "Closed") {
      return res.status(400).json({ error: "This campaign is closed and no longer accepting donations." });
    }
    if (campaign.deadline && new Date(campaign.deadline) < new Date()) {
      return res.status(400).json({ error: "This campaign has ended." });
    }

    // ── Get donor_id from JWT (optional — guest donations allowed) ──
    let donorId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      if (user) donorId = user.id;
    }

    // ── Calculate financials ──
    const PLATFORM_FEE_PERCENT = 0.01;
    const platformFee     = Math.round(numericAmount * PLATFORM_FEE_PERCENT * 100) / 100;
    const amountToCreator = Math.round((numericAmount - platformFee) * 100) / 100;

    // ── Generate receipt reference ──
    const receipt = `ARISHU-${campaignId.slice(0, 8).toUpperCase()}-${Date.now()}`;

    // ── Insert pending transaction as source of truth ──
    const { data: txn, error: insertErr } = await supabaseAdmin
      .from("payment_transactions")
      .insert({
        campaign_id:      campaignId,
        creator_id:       campaign.creator_id,
        donor_id:         donorId,
        donor_name:       anonymous ? "Anonymous" : donorName.trim(),
        donor_email:      donorEmail?.trim() || null,
        donor_country:    donorCountry?.trim() || null,
        donor_state:      donorState?.trim() || null,
        donor_city:       donorCity?.trim() || null,
        anonymous,
        supporter_message: supporterMessage?.trim() || null,
        amount:           numericAmount,
        platform_fee:     platformFee,
        amount_to_creator: amountToCreator,
        currency:         currency.toUpperCase(),
        payment_gateway:  "stripe",
        receipt,
        status:           "pending",
        verification_status: "unverified",
        webhook_verified: false,
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Failed to insert pending transaction:", insertErr);
      return res.status(500).json({ error: "Failed to create payment record." });
    }

    // Origin URL for success/cancel redirection
    const origin = clientOrigin || req.headers.origin || req.headers.referer?.replace(/\/$/, "") || "http://localhost:3000";

    // ── Create Stripe Checkout Session ──
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: (currency || "inr").toLowerCase(),
            product_data: {
              name: `Support Campaign: ${campaign.title}`,
              description: `Donation to "${campaign.title}" on Arishu Creators Hub`,
            },
            unit_amount: Math.round(numericAmount * 100), // in smallest currency unit (paise/cents)
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      customer_email: donorEmail?.trim() || undefined,
      client_reference_id: txn.id,
      metadata: {
        type: "donation",
        transactionId: txn.id,
        campaignId: campaign.id,
        creatorId: campaign.creator_id || "",
        donorName: anonymous ? "Anonymous" : donorName.trim(),
        donorEmail: donorEmail?.trim() || "",
        donorCountry: donorCountry || "",
        donorState: donorState || "",
        donorCity: donorCity || "",
        anonymous: anonymous ? "true" : "false",
        supporterMessage: supporterMessage || "",
        amount: String(numericAmount),
        receipt,
      },
      success_url: `${origin}/campaigns/${campaignId}/fund?session_id={CHECKOUT_SESSION_ID}&status=success`,
      cancel_url: `${origin}/campaigns/${campaignId}/fund?status=cancelled`,
    });

    // Update pending transaction with session ID
    await supabaseAdmin
      .from("payment_transactions")
      .update({ gateway_order_id: session.id })
      .eq("id", txn.id);

    console.log(`Stripe session created: ${session.id} | txn: ${txn.id} | ₹${numericAmount}`);

    return res.status(200).json({
      success:       true,
      sessionId:     session.id,
      url:           session.url,
      receipt,
      transactionId: txn.id,
      amountToCreator,
      platformFee,
    });

  } catch (err) {
    console.error("Error in create-checkout-session:", err);
    return res.status(500).json({ error: "Failed to create Stripe checkout session: " + err.message });
  }
});


// ── Endpoint 2: Create Stripe Checkout Session for Membership Subscription ────
app.post("/api/payments/stripe/create-membership-session", async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured. Add Stripe credentials." });
  }

  try {
    const {
      tier = "Premium Monthly",
      amount = 50,
      userId,
      userEmail,
      name,
      returnTo = "/creator/portfolio",
      origin: clientOrigin,
    } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId is required for membership subscription." });
    }

    const numericAmount = Math.round(Number(amount) * 100) / 100;
    const origin = clientOrigin || req.headers.origin || req.headers.referer?.replace(/\/$/, "") || "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "inr",
            product_data: {
              name: `Arishu Membership: ${tier}`,
              description: `Subscription to ${tier} on Arishu Creators Hub`,
            },
            unit_amount: Math.round(numericAmount * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      customer_email: userEmail || undefined,
      client_reference_id: userId,
      metadata: {
        type: "membership",
        userId: userId,
        tier: tier,
        returnTo: returnTo,
        name: name || "",
      },
      success_url: `${origin}/checkout?session_id={CHECKOUT_SESSION_ID}&status=success&tier=${encodeURIComponent(tier)}&returnTo=${encodeURIComponent(returnTo)}`,
      cancel_url: `${origin}/checkout?status=cancelled&tier=${encodeURIComponent(tier)}&returnTo=${encodeURIComponent(returnTo)}`,
    });

    console.log(`Stripe membership session created: ${session.id} | user: ${userId} | tier: ${tier}`);

    return res.status(200).json({
      success:   true,
      sessionId: session.id,
      url:       session.url,
    });

  } catch (err) {
    console.error("Error in create-membership-session:", err);
    return res.status(500).json({ error: "Failed to create membership session: " + err.message });
  }
});


// ── Endpoint 3: Verify Stripe Session ─────────────────────────────────────────
app.all(["/api/payments/stripe/verify-session", "/api/payments/razorpay/verify"], async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured." });
  }

  try {
    const sessionId = req.query.sessionId || req.query.session_id || req.body?.sessionId || req.body?.session_id;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required." });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (!session) {
      return res.status(404).json({ error: "Session not found on Stripe." });
    }

    const isPaid = session.payment_status === "paid";

    if (!isPaid) {
      return res.status(400).json({
        success: false,
        error: `Payment status is ${session.payment_status}. Payment was not completed.`,
      });
    }

    // Handle Membership Verification
    if (session.metadata?.type === "membership") {
      const targetUserId = session.metadata.userId || session.client_reference_id;
      if (targetUserId) {
        await supabaseAdmin
          .from("profiles")
          .update({ is_subscribed: true })
          .eq("id", targetUserId);
      }
      return res.status(200).json({
        success: true,
        isSubscribed: true,
        tier: session.metadata.tier,
        paymentId: session.payment_intent || session.id,
        returnTo: session.metadata.returnTo || "/creator/portfolio",
      });
    }

    // Handle Donation / Campaign Verification
    const transactionId = session.metadata?.transactionId || session.client_reference_id;
    let txn = null;

    if (transactionId) {
      const { data } = await supabaseAdmin
        .from("payment_transactions")
        .select("*")
        .eq("id", transactionId)
        .maybeSingle();
      txn = data;
    }

    if (!txn) {
      const { data } = await supabaseAdmin
        .from("payment_transactions")
        .select("*")
        .eq("gateway_order_id", session.id)
        .maybeSingle();
      txn = data;
    }

    if (txn) {
      // Update transaction status
      await supabaseAdmin
        .from("payment_transactions")
        .update({
          status:              "captured",
          verification_status: "verified",
          webhook_verified:    true,
          gateway_payment_id:  session.payment_intent || session.id,
          payment_method:      "card",
          updated_at:          new Date().toISOString(),
        })
        .eq("id", txn.id);

      // Check if already synced in payments table
      const { data: existingPayment } = await supabaseAdmin
        .from("payments")
        .select("id")
        .eq("gateway_order_id", session.id)
        .maybeSingle();

      if (!existingPayment) {
        await supabaseAdmin.from("payments").insert({
          campaign_id:            txn.campaign_id,
          creator_id:             txn.creator_id,
          donor_id:               txn.donor_id,
          donor_name:             txn.donor_name,
          donor_email:            txn.donor_email,
          donor_country:          txn.donor_country,
          donor_state:            txn.donor_state,
          donor_city:             txn.donor_city,
          amount:                 txn.amount,
          platform_fee:           txn.platform_fee,
          amount_to_creator:      txn.amount_to_creator,
          currency:               txn.currency,
          payment_gateway:        "stripe",
          gateway_payment_id:     session.payment_intent || session.id,
          gateway_order_id:       session.id,
          status:                 "success",
          anonymous:              txn.anonymous,
          supporter_message:      txn.supporter_message,
        });

        // Update campaign stats
        if (txn.campaign_id) {
          const { data: campaign } = await supabaseAdmin
            .from("campaigns")
            .select("raised_amount, backers_count")
            .eq("id", txn.campaign_id)
            .maybeSingle();

          if (campaign) {
            await supabaseAdmin
              .from("campaigns")
              .update({
                raised_amount: (Number(campaign.raised_amount) || 0) + txn.amount,
                backers_count: (Number(campaign.backers_count) || 0) + 1,
              })
              .eq("id", txn.campaign_id);
          }
        }
      }

      return res.status(200).json({
        success: true,
        paymentId: session.payment_intent || session.id,
        transaction: txn,
        receipt: txn.receipt,
        amount: txn.amount,
        amountToCreator: txn.amount_to_creator,
        platformFee: txn.platform_fee,
      });
    }

    return res.status(200).json({
      success: true,
      paymentId: session.payment_intent || session.id,
      session,
    });

  } catch (err) {
    console.error("Error in verify-session:", err);
    return res.status(500).json({ error: "Verification failed: " + err.message });
  }
});


// ── Endpoint 4: Stripe Webhook ───────────────────────────────────────────────
app.post(
  ["/api/payments/stripe/webhook", "/api/payments/razorpay/webhook"],
  express.raw({ type: "application/json" }),
  async (req, res) => {
    let event;
    const sig = req.headers["stripe-signature"];

    if (stripeWebhookSecret && !stripeWebhookSecret.includes("REPLACE") && sig) {
      try {
        event = stripe.webhooks.constructEvent(req.body, sig, stripeWebhookSecret);
      } catch (err) {
        console.warn("⚠️ Stripe webhook signature verification failed:", err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
      }
    } else {
      try {
        event = JSON.parse(req.body.toString());
      } catch (err) {
        return res.status(400).send(`Invalid payload: ${err.message}`);
      }
    }

    res.status(200).json({ received: true });

    try {
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;

        // Log raw webhook
        try {
          await supabaseAdmin.from("payment_webhooks").insert({
            gateway:    "stripe",
            event_type: event.type,
            payload:    event,
            processed:  false,
          });
        } catch (logErr) {
          console.warn("Non-fatal: failed to log raw webhook:", logErr.message);
        }

        if (session.metadata?.type === "membership") {
          const targetUserId = session.metadata.userId || session.client_reference_id;
          if (targetUserId) {
            await supabaseAdmin
              .from("profiles")
              .update({ is_subscribed: true })
              .eq("id", targetUserId);
            console.log(`✅ Webhook: Membership activated for user ${targetUserId}`);
          }
        } else {
          // Donation
          const sessionId = session.id;
          const { data: txn } = await supabaseAdmin
            .from("payment_transactions")
            .select("*")
            .eq("gateway_order_id", sessionId)
            .maybeSingle();

          if (txn && !txn.webhook_verified) {
            await supabaseAdmin
              .from("payment_transactions")
              .update({
                status:            "captured",
                webhook_verified:  true,
                gateway_payment_id: session.payment_intent || sessionId,
                payment_method:    "card",
                updated_at:        new Date().toISOString(),
              })
              .eq("id", txn.id);

            await supabaseAdmin.from("payments").insert({
              campaign_id:            txn.campaign_id,
              creator_id:             txn.creator_id,
              donor_id:               txn.donor_id,
              donor_name:             txn.donor_name,
              donor_email:            txn.donor_email,
              donor_country:          txn.donor_country,
              donor_state:            txn.donor_state,
              donor_city:             txn.donor_city,
              amount:                 txn.amount,
              platform_fee:           txn.platform_fee,
              amount_to_creator:      txn.amount_to_creator,
              currency:               txn.currency,
              payment_gateway:        "stripe",
              gateway_payment_id:     session.payment_intent || sessionId,
              gateway_order_id:       sessionId,
              status:                 "success",
              anonymous:              txn.anonymous,
              supporter_message:      txn.supporter_message,
            });

            if (txn.campaign_id) {
              const { data: campaign } = await supabaseAdmin
                .from("campaigns")
                .select("raised_amount, backers_count")
                .eq("id", txn.campaign_id)
                .maybeSingle();

              if (campaign) {
                await supabaseAdmin
                  .from("campaigns")
                  .update({
                    raised_amount: (Number(campaign.raised_amount) || 0) + txn.amount,
                    backers_count: (Number(campaign.backers_count) || 0) + 1,
                  })
                  .eq("id", txn.campaign_id);
              }
            }

            console.log(`✅ Stripe webhook processed donation for order=${sessionId}`);
          }
        }
      }
    } catch (err) {
      console.error("Error processing Stripe webhook:", err);
    }
  }
);


// Start Server
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;
