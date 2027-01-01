// Business details the client team edits in Admin → Settings.
import "server-only";
import { cache } from "react";
import type { Category } from "./courses";
import { createAdminClient, hasAdminDb } from "./supabase/admin";

export type Settings = {
  /** Exactly as registered with the boards. */
  providerName: string;
  brnNumber: string;
  bvnptNumber: string;
  nacNumber: string;
  supportEmail: string;
  supportHours: string;
  address: string;
  /** Turn on once a lawyer or the owner has approved /terms, /privacy and /refund-policy. */
  legalApproved: boolean;
  membershipEnabled: boolean;
  membershipPrice: number;
  membershipEndsOn: string;
  dealEnabled: boolean;
};

export const defaultSettings: Settings = {
  providerName: "CompassCEU",
  brnNumber: "",
  bvnptNumber: "",
  nacNumber: "",
  supportEmail: "",
  supportHours: "",
  address: "",
  legalApproved: false,
  membershipEnabled: false,
  membershipPrice: 79,
  membershipEndsOn: "2027-12-31",
  dealEnabled: false,
};

export const getSettings = cache(async (): Promise<Settings> => {
  if (!hasAdminDb()) return defaultSettings;
  const { data, error } = await createAdminClient().from("site_settings").select("data").maybeSingle();
  if (error) console.error("[settings]", error.message);
  return { ...defaultSettings, ...((data?.data as Partial<Settings>) ?? {}) };
});

/** The board approval number for a profession, or "" while it's still pending. */
export function approvalNumber(s: Settings, p: Category) {
  return p === "RN" ? s.brnNumber : p === "LVN" ? s.bvnptNumber : s.nacNumber;
}

/** Statement printed on certificates and course pages. The RN sentence is the BRN's required wording. */
export function providerStatement(s: Settings, p: Category, hours: number): string | null {
  const n = approvalNumber(s, p);
  if (!n) return null;
  if (p === "RN")
    return `Provider approved by the California Board of Registered Nursing, Provider # ${n}, for ${hours} Contact Hours`;
  if (p === "LVN")
    return `Provider approved by the California Board of Vocational Nursing and Psychiatric Technicians, Provider # ${n}, for ${hours} contact hours`;
  return `California Department of Public Health, Nurse Aide Certification (NAC) Provider # ${n}, for ${hours} hours (online)`;
}
