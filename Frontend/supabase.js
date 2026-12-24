import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm";
import { PHYSICS_CONFIG } from "./config.js";

const SUPABASE_URL = (PHYSICS_CONFIG?.supabaseUrl || "").trim();
const SUPABASE_KEY = (PHYSICS_CONFIG?.supabasePublishableKey || "").trim();

let clientInstance = null;

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return clientInstance;
}

export async function getSignedInUser() {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser();
    if (error) return null;
    return data?.user ?? null;
  } catch {
    return null;
  }
}

export function onAuthChange(callback) {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((event, session) => {
    callback(session?.user ?? null, event);
  });
  return () => data?.subscription?.unsubscribe();
}

export async function signInWithEmail(email, password) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, user: null, error: "Supabase not configured" };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, user: null, error: error.message };
  return { ok: true, user: data?.user ?? null, error: null };
}

export async function signUpWithEmail(email, password) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, user: null, needsConfirm: false, error: "Supabase not configured" };
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: redirectTo ? { emailRedirectTo: redirectTo } : undefined
  });
  if (error) return { ok: false, user: null, needsConfirm: false, error: error.message };
  const needsConfirm = Boolean(data?.user && !data?.session);
  return { ok: true, user: data?.user ?? null, needsConfirm, error: null };
}

export async function signInWithGoogle() {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase not configured" };
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: redirectTo ? { redirectTo } : undefined
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, url: data?.url ?? null, error: null };
}

export async function signOutUser() {
  const client = getSupabaseClient();
  if (!client) return { ok: true, error: null };
  const { error } = await client.auth.signOut();
  return { ok: !error, error: error?.message ?? null };
}

export async function sendPasswordResetEmail(email) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase not configured" };
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : undefined;
  const { error } = await client.auth.resetPasswordForEmail(
    email,
    redirectTo ? { redirectTo } : undefined
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

export async function updateUserPassword(newPassword) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase not configured" };
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

export async function fetchCloudScenes() {
  const client = getSupabaseClient();
  if (!client) return { ok: false, scenes: [], error: "Supabase not configured" };
  const { data, error } = await client
    .from("physics_scenes")
    .select("id, name, lesson, state, created_at, updated_at")
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) return { ok: false, scenes: [], error: error.message };
  return { ok: true, scenes: data ?? [], error: null };
}

export async function saveCloudScene(name, state) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, scene: null, error: "Supabase not configured" };
  const { data, error } = await client
    .from("physics_scenes")
    .insert({ name, lesson: state.lesson, state })
    .select("id, name, lesson, state, created_at, updated_at")
    .single();

  if (error) return { ok: false, scene: null, error: error.message };
  return { ok: true, scene: data ?? null, error: null };
}

export async function deleteCloudScene(sceneId) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase not configured" };
  const { error } = await client.from("physics_scenes").delete().eq("id", sceneId);
  return { ok: !error, error: error?.message ?? null };
}
