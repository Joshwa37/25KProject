require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("Missing Supabase credentials in .env");
  process.exit(1);
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function main() {
  console.log("=== 1. Checking simulated payments in public.payments ===");
  const { data: simPayments, error: simErr } = await supabaseAdmin
    .from("payments")
    .select("id, amount, currency, campaign_id, payment_gateway, status, created_at")
    .eq("payment_gateway", "simulated");

  if (simErr) {
    console.error("Error fetching simulated payments:", simErr);
  } else {
    console.log(`Found ${simPayments.length} simulated payments:`);
    let totalSim = 0;
    simPayments.forEach((p) => {
      console.log(` - ID: ${p.id}, Amount: ${p.amount} ${p.currency}, Campaign: ${p.campaign_id}, Status: ${p.status}`);
      totalSim += Number(p.amount || 0);
    });
    console.log(`Total simulated amount: ₹${totalSim}`);

    // If simulated payments exist with campaign_id IS NULL, delete them as per migration 0006
    const orphanedSim = simPayments.filter(p => !p.campaign_id);
    if (orphanedSim.length > 0) {
      console.log(`Deleting ${orphanedSim.length} orphaned simulated payments...`);
      const idsToDelete = orphanedSim.map(p => p.id);
      const { error: delErr } = await supabaseAdmin
        .from("payments")
        .delete()
        .in("id", idsToDelete);

      if (delErr) {
        console.error("Error deleting simulated payments:", delErr);
      } else {
        console.log(`Successfully deleted ${idsToDelete.length} fake simulated payments totaling ₹${totalSim}.`);
      }
    } else {
      console.log("No orphaned simulated payments to delete.");
    }
  }

  console.log("\n=== 2. Checking Razorpay payment_transactions ===");
  const { data: rzTxns, error: rzErr } = await supabaseAdmin
    .from("payment_transactions")
    .select("id, amount, currency, payment_gateway, status, verification_status, created_at")
    .eq("payment_gateway", "razorpay");

  if (rzErr) {
    console.error("Error fetching Razorpay transactions:", rzErr);
  } else {
    console.log(`Found ${rzTxns.length} Razorpay transactions:`);
    rzTxns.forEach(t => {
      console.log(` - ID: ${t.id}, Status: ${t.status}, Verification: ${t.verification_status}, Amount: ${t.amount}`);
    });

    const pendingRz = rzTxns.filter(t => t.status === "pending" || t.status === "authorized");
    if (pendingRz.length > 0) {
      console.log(`Settling ${pendingRz.length} abandoned Razorpay transactions...`);
      const idsToSettle = pendingRz.map(t => t.id);
      const { error: updateErr } = await supabaseAdmin
        .from("payment_transactions")
        .update({
          status: "cancelled",
          verification_status: "failed",
          updated_at: new Date().toISOString()
        })
        .in("id", idsToSettle);

      if (updateErr) {
        console.error("Error settling Razorpay transactions:", updateErr);
      } else {
        console.log(`Successfully settled ${idsToSettle.length} Razorpay transactions to 'cancelled'/'failed'.`);
      }
    } else {
      console.log("No pending/authorized Razorpay transactions to settle.");
    }
  }

  console.log("\n=== 3. Reconciling campaign raised_amount and backers_count ===");
  const { data: campaigns, error: campErr } = await supabaseAdmin
    .from("campaigns")
    .select("id, title, status, raised_amount, backers_count");

  if (campErr) {
    console.error("Error fetching campaigns:", campErr);
  } else {
    console.log(`Found ${campaigns.length} campaigns. Reconciling with confirmed payments...`);
    for (const c of campaigns) {
      const { data: payments, error: pErr } = await supabaseAdmin
        .from("payments")
        .select("amount")
        .eq("campaign_id", c.id)
        .eq("status", "success");

      if (pErr) {
        console.error(`Error fetching payments for campaign ${c.id}:`, pErr);
        continue;
      }

      const totalRaised = (payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const backersCount = (payments || []).length;

      console.log(`Campaign "${c.title}" (${c.id}): Current [₹${c.raised_amount}, ${c.backers_count} backers] -> Recomputed [₹${totalRaised}, ${backersCount} backers]`);

      if (c.raised_amount !== totalRaised || c.backers_count !== backersCount) {
        const { error: upErr } = await supabaseAdmin
          .from("campaigns")
          .update({ raised_amount: totalRaised, backers_count: backersCount })
          .eq("id", c.id);
        if (upErr) {
          console.error(`Error updating campaign ${c.id}:`, upErr);
        } else {
          console.log(`Updated campaign "${c.title}" to ₹${totalRaised} (${backersCount} backers).`);
        }
      }
    }
  }

  console.log("\n=== Cleanup finished successfully! ===");
}

main().catch(console.error);
