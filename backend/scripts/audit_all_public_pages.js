const PROD_URL = "https://25-k-project-19gl.vercel.app";

const pagesToTest = [
  { path: "/", name: "Homepage" },
  { path: "/projects", name: "Films & Projects" },
  { path: "/festival", name: "Festival & Events" },
  { path: "/talent", name: "Talent Directory" },
  { path: "/campaigns", name: "Campaigns Directory" },
  { path: "/membership", name: "Membership Tiers" },
  { path: "/how-it-works", name: "How It Works" },
  { path: "/about", name: "About Us" },
  { path: "/help", name: "Help Centre" },
  { path: "/terms", name: "Terms & Conditions" },
  { path: "/privacy", name: "Privacy Policy" },
  { path: "/login", name: "Sign In" },
  { path: "/register", name: "Sign Up" },
  { path: "/checkout", name: "Membership Checkout" },
  { path: "/creator", name: "Creator Portal (Protected)" },
  { path: "/admin", name: "Admin Portal (Protected)" },
  { path: "/dashboard", name: "Supporter Dashboard (Protected)" },
  { path: "/campaigns/46d4b401-15e3-4dcf-ae17-9e4ce4f207b4", name: "Campaign Details (Testing 1)" },
  { path: "/campaigns/46d4b401-15e3-4dcf-ae17-9e4ce4f207b4/fund", name: "Campaign Fund Page (Testing 1)" },
  { path: "/campaigns/4dec653c-b99f-428b-a3fa-7eb3856eced5", name: "Campaign Details (The Golden Journey)" },
  { path: "/campaigns/4dec653c-b99f-428b-a3fa-7eb3856eced5/fund", name: "Campaign Fund Page (The Golden Journey)" },
];

async function runLiveAudit() {
  console.log("================================================================================");
  console.log("LIVE PRODUCTION PAGES & ASSETS CRAWL AUDIT");
  console.log(`Base URL: ${PROD_URL}`);
  console.log("================================================================================\n");

  let passed = 0;
  let failed = 0;
  const imageAssets = new Set();

  for (const page of pagesToTest) {
    const fullUrl = `${PROD_URL}${page.path}`;
    try {
      const res = await fetch(fullUrl, { redirect: "follow" });
      const html = await res.text();
      const status = res.status;

      // Extract image tags to check for broken assets
      const imgMatches = [...html.matchAll(/<img[^>]+src="([^">]+)"/g)].map((m) => m[1]);
      imgMatches.forEach((src) => {
        if (!src.startsWith("data:") && !src.startsWith("blob:")) {
          imageAssets.add(src.startsWith("http") ? src : `${PROD_URL}${src}`);
        }
      });

      const hasGoldBranding =
        html.includes("F2CA50") ||
        html.includes("f2ca50") ||
        html.includes("text-champagne") ||
        html.includes("text-primary") ||
        html.includes("gold");

      if (status === 200) {
        passed++;
        console.log(`[PASS] ${page.name} (${page.path}) -> HTTP ${status} | Gold Branding: ${hasGoldBranding ? "Yes" : "N/A"}`);
      } else {
        failed++;
        console.log(`[FAIL] ${page.name} (${page.path}) -> HTTP ${status}`);
      }
    } catch (err) {
      failed++;
      console.log(`[FAIL] ${page.name} (${page.path}) -> Error: ${err.message}`);
    }
  }

  console.log("\n--- Checking Sample Discovered Image Assets ---");
  let imgPassed = 0;
  let imgFailed = 0;
  const sampleImages = [...imageAssets].slice(0, 15);
  for (const imgUrl of sampleImages) {
    try {
      const imgRes = await fetch(imgUrl, { method: "HEAD" });
      if (imgRes.status < 400) {
        imgPassed++;
        console.log(`[OK] ${imgRes.status} -> ${imgUrl.slice(0, 80)}...`);
      } else {
        imgFailed++;
        console.log(`[BROKEN ${imgRes.status}] -> ${imgUrl}`);
      }
    } catch (e) {
      imgFailed++;
      console.log(`[ERR] ${e.message} -> ${imgUrl}`);
    }
  }

  console.log("\n================================================================================");
  console.log(`CRAWL SUMMARY:`);
  console.log(`Pages Tested: ${pagesToTest.length} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`Sample Images Tested: ${sampleImages.length} | Accessible: ${imgPassed} | Broken: ${imgFailed}`);
  console.log("================================================================================");
}

runLiveAudit().catch(console.error);
