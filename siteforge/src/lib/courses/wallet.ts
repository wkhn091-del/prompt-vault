"use client";

import type { CourseId, CourseProgress, RawCourse } from "./types";
import { loadCourseProgress, saveCourseProgress } from "./progress";
import { createBrowserClient, hasSupabaseEnv } from "../supabase";
import { VAULT_URL } from "../vault-url";

export const COINS_PER_STAGE = 15;
export const COINS_MEDAL_BONUS = 50;
export const WALLET_EVENT = "siteforge-wallet";

export function notifyWallet() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(WALLET_EVENT));
}

type AwardPayload =
  | { kind: "stage"; courseId: string; stageId: string }
  | { kind: "medal"; courseId: string; medalId: string };

/**
 * Credit shared Vault balance via server award API (not client updateUser).
 * Amounts are fixed on Vault — this only identifies the stage/medal once.
 */
async function creditSharedAcademyAward(payload: AwardPayload) {
  if (!hasSupabaseEnv() || typeof window === "undefined") return;
  try {
    const supabase = createBrowserClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch(`${VAULT_URL}/api/shop/award`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    notifyWallet();
  } catch {
    /* offline / guest — local course coins still apply */
  }
}

export function courseCoins(courseId: CourseId): number {
  return loadCourseProgress(courseId).coins ?? 0;
}

export function totalCoins(courseIds: CourseId[]): number {
  return courseIds.reduce((n, id) => n + courseCoins(id), 0);
}

export function isMedalEarned(
  progress: CourseProgress,
  course: RawCourse,
  medalId: string,
): boolean {
  if (progress.medals?.includes(medalId)) return true;
  const mod = course.modules.find((m) => m.medal === medalId);
  if (!mod) return false;
  return mod.stages.every((id) => progress.completed.includes(id));
}

/**
 * Call AFTER the stage is marked completed in progress.
 * Awards stage coins once + medal bonus when a module medal unlocks.
 */
export function awardStageCompletion(
  courseId: CourseId,
  stageId: string,
  course: {
    modules: Array<{ id: string; medal: string; stages: string[] }>;
  },
): { coinsGained: number; newMedals: string[] } {
  const p = loadCourseProgress(courseId);
  const paid = p.coinStages ?? [];
  let coinsGained = 0;
  const newMedals: string[] = [];
  const medals = new Set(p.medals ?? []);
  let stageAward = false;

  if (!paid.includes(stageId)) {
    coinsGained += COINS_PER_STAGE;
    p.coinStages = [...paid, stageId];
    stageAward = true;
  }

  for (const mod of course.modules) {
    if (mod.id === "B" || !mod.medal) continue;
    if (medals.has(mod.medal)) continue;
    if (!mod.stages.includes(stageId)) continue;
    const allDone = mod.stages.every((id) => p.completed.includes(id));
    if (allDone) {
      medals.add(mod.medal);
      newMedals.push(mod.medal);
      coinsGained += COINS_MEDAL_BONUS;
    }
  }

  if (coinsGained > 0 || newMedals.length) {
    p.coins = (p.coins ?? 0) + coinsGained;
    p.medals = [...medals];
    saveCourseProgress(p);
    notifyWallet();
    if (stageAward) {
      void creditSharedAcademyAward({ kind: "stage", courseId, stageId });
    }
    for (const medalId of newMedals) {
      void creditSharedAcademyAward({ kind: "medal", courseId, medalId });
    }
  }

  return { coinsGained, newMedals };
}
