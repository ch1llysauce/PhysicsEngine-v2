/**
 * Public frontend runtime configuration.
 * On Vercel, "/ml-api" proxies same-origin requests via Frontend/vercel.json
 * to Render, avoiding cross-origin adblocker blocks and CORS issues.
 */
export const PHYSICS_CONFIG = {
  mlApiUrl: "/ml-api"
};
