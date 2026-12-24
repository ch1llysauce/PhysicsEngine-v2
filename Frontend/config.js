/**
 * Public frontend runtime configuration.
 * On Vercel, "/ml-api" proxies same-origin requests via Frontend/vercel.json
 * to Render, avoiding cross-origin adblocker blocks and CORS issues.
 * Supabase URL and Publishable Key are public client credentials protected by Postgres RLS.
 */
export const PHYSICS_CONFIG = {
  mlApiUrl: "/ml-api",
  supabaseUrl: "https://gicbcphyquouegdvvnzj.supabase.co",
  supabasePublishableKey: "sb_publishable_SFPNrRVC5WLB9QY9dU7j0A_RkvGiLrg"
};
