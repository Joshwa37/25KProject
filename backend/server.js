require("dotenv").config();
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const twilio = require("twilio");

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

// Helper: Generate a deterministic password based on phone number and server secret
function getDeterministicPassword(phone) {
  const secret = process.env.SERVER_SECRET || "fallback_default_secret_dont_use_in_prod";
  return crypto.createHmac("sha256", secret).update(phone).digest("hex");
}

// Endpoint: Send OTP to WhatsApp
app.post("/api/auth/send-otp", async (req, res) => {
  const { phone } = req.body;

  if (!phone) {
    return res.status(400).json({ error: "Phone number is required." });
  }

  // Format: Ensure it has country code prefix
  const cleanPhone = phone.trim().replace(/\s+/g, "");
  if (!cleanPhone.startsWith("+")) {
    return res.status(400).json({ error: "Phone number must include country code (e.g., +91...)." });
  }

  // Generate 6-digit OTP
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes validity

  try {
    // 1. Insert OTP into Supabase table
    const { error: dbError } = await supabaseAdmin
      .from("whatsapp_otps")
      .insert({
        phone: cleanPhone,
        code: code,
        expires_at: expiresAt,
        verified: false
      });

    if (dbError) {
      console.error("Database insert error:", dbError);
      return res.status(500).json({ error: "Failed to generate OTP record." });
    }

    // 2. Send via Twilio WhatsApp Sandbox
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
      .order("created_at", { ascending: false })
      .limit(1);

    if (otpError) {
      console.error("Database query error:", otpError);
      return res.status(500).json({ error: "Failed to verify OTP." });
    }

    if (!otpData || otpData.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    const matchedOtp = otpData[0];

    // Mark OTP as verified
    await supabaseAdmin
      .from("whatsapp_otps")
      .update({ verified: true })
      .eq("id", matchedOtp.id);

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

// Start Server
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;

