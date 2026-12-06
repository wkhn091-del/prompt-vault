import { saveEmail } from "@/lib/auth-local";
import { oauthCallbackUrl } from "@/lib/auth-oauth";
import { createBrowserClient, hasSupabaseEnv } from "@/lib/supabase";

export type AuthResult = { error?: string; info?: string };

/** Matches Supabase Auth default minimum (Dashboard → Auth → Providers → Email). */
export const MIN_PASSWORD_LENGTH = 6;

function ensureSupabase(): ReturnType<typeof createBrowserClient> | null {
  if (!hasSupabaseEnv()) return null;
  return createBrowserClient();
}

function passwordTooShort(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

function redirectTo(nextPath = "/"): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : undefined;
  return `${oauthCallbackUrl(origin)}?next=${encodeURIComponent(nextPath)}`;
}

export async function signInWithPassword(
  email: string,
  password: string,
  captchaToken?: string | null,
): Promise<AuthResult> {
  const supabase = ensureSupabase();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
    options: { captchaToken: captchaToken || undefined },
  });
  if (error) {
    const msg = error.message || "Sign in failed.";
    if (/invalid login credentials/i.test(msg)) {
      return {
        error:
          "Wrong email or password. If you signed up with Google, use Continue with Google — or create an account under Sign up.",
      };
    }
    if (/email not confirmed/i.test(msg)) {
      return {
        error:
          "Confirm your email first — open the link we sent, then sign in again.",
      };
    }
    return { error: msg };
  }
  if (data.user?.email) saveEmail(data.user.email);
  return {};
}

export async function signUpWithPassword(
  email: string,
  password: string,
  nextPath = "/",
  captchaToken?: string | null,
): Promise<AuthResult> {
  const supabase = ensureSupabase();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }
  const tooShort = passwordTooShort(password);
  if (tooShort) return { error: tooShort };
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      emailRedirectTo: redirectTo(nextPath),
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) {
    const msg = error.message || "Sign up failed.";
    if (/signups not allowed|signup is disabled/i.test(msg)) {
      return {
        error:
          "Sign-ups are disabled in Supabase. Turn on Allow new users to sign up under Authentication → Providers → Email.",
      };
    }
    if (/already registered|already been registered|user already exists/i.test(msg)) {
      return {
        error: "This email already has an account — switch to Sign in.",
      };
    }
    if (/password/i.test(msg) && /(?:at least|least|characters|length|short)/i.test(msg)) {
      return { error: msg };
    }
    return { error: msg };
  }
  // Supabase returns a user with empty identities when the email is taken
  // and "Confirm email" is on — treat as existing account, not a new signup.
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    return {
      error: "This email already has an account — switch to Sign in.",
    };
  }
  if (data.session?.user?.email) {
    saveEmail(data.session.user.email);
    return { info: "Account created — you're signed in." };
  }
  if (data.user?.email) saveEmail(data.user.email);
  return {
    info: "Check your email to confirm the account, then sign in.",
  };
}

export async function signInWithMagicLink(
  email: string,
  nextPath = "/",
  createUser = false,
  captchaToken?: string | null,
): Promise<AuthResult> {
  const supabase = ensureSupabase();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: redirectTo(nextPath),
      shouldCreateUser: createUser,
      captchaToken: captchaToken || undefined,
    },
  });
  if (error) {
    const msg = error.message || "Magic link failed.";
    if (/signups not allowed|signup is disabled/i.test(msg)) {
      return {
        error:
          "Sign-ups are disabled in Supabase. Turn on Allow new users to sign up under Authentication → Providers → Email.",
      };
    }
    return { error: msg };
  }
  saveEmail(email.trim().toLowerCase());
  return {
    info: createUser
      ? "Magic link sent — open it to create your account."
      : "Magic link sent — check your inbox.",
  };
}

/** Verify the numeric code from the magic-link / OTP email. */
export async function verifyEmailOtp(
  email: string,
  token: string,
): Promise<AuthResult> {
  const supabase = ensureSupabase();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }
  const code = token.replace(/\s+/g, "").trim();
  if (!code || code.length < 6) {
    return { error: "Enter the full code from your email." };
  }
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code,
    type: "email",
  });
  if (error) {
    // Magic-link mails sometimes verify as type magiclink.
    const retry = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code,
      type: "magiclink",
    });
    if (retry.error) {
      return {
        error:
          error.message ||
          retry.error.message ||
          "Invalid or expired code. Request a new link.",
      };
    }
    if (retry.data.user?.email) saveEmail(retry.data.user.email);
    return {};
  }
  if (data.user?.email) saveEmail(data.user.email);
  return {};
}

export async function sendPasswordReset(
  email: string,
  nextPath = "/login",
  captchaToken?: string | null,
): Promise<AuthResult> {
  const supabase = ensureSupabase();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    {
      redirectTo: redirectTo(nextPath),
      captchaToken: captchaToken || undefined,
    },
  );
  if (error) return { error: error.message };
  return { info: "Password reset email sent — check your inbox." };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const supabase = ensureSupabase();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }
  const tooShort = passwordTooShort(password);
  if (tooShort) return { error: tooShort };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { info: "Password updated." };
}
