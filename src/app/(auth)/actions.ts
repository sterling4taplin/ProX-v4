"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/url";

export type FormState = { error?: string; success?: string } | undefined;

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email");
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Please confirm your email first — check your inbox for the ProX link." };
    }
    return { error: "That email and password don't match. Try again or reset your password." };
  }
  redirect("/home");
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const fullName = text(fd, "full_name");
  const email = text(fd, "email");
  const password = String(fd.get("password") ?? "");

  if (!fullName) return { error: "Enter your name." };
  if (!email.includes("@")) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };

  const supabase = await createClient();
  const site = await getSiteUrl();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${site}/auth/confirm?next=/home`,
    },
  });
  if (error) {
    if (error.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one." };
    if (error.code === "over_email_send_rate_limit") {
      return { error: "Too many emails sent recently. Please wait a few minutes and try again." };
    }
    return { error: "We couldn't create your account. Please try again." };
  }
  // If email confirmation is turned off in Supabase, the user is signed in already.
  if (data.session) redirect("/home");

  return {
    success: `Almost there! We sent a confirmation link to ${email}. Open it on this device to finish signing up.`,
  };
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email");
  if (!email.includes("@")) return { error: "Enter a valid email address." };

  const supabase = await createClient();
  const site = await getSiteUrl();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${site}/auth/confirm?next=/set-password`,
  });
  // Same message either way, so nobody can use this to check who has an account.
  return { success: `If ${email} has a ProX account, a reset link is on its way.` };
}

export async function setPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };
  if (password !== confirm) return { error: "The two passwords don't match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Pick a different password from your old one." };
    if (error.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one." };
    return { error: "Your link may have expired. Request a new one and try again." };
  }
  redirect("/home");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
