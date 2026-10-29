"use server";

import { prisma } from "@/lib/prisma";

export interface StudentSignupProfileInput {
  userId?: string;
  email: string;
  name: string;
  phone?: string;
  age?: number | string | null;
  gender?: string | null;
  state?: string | null;
  academicStage?: string | null;
  targetExam?: string | null;
  targetYear?: string | null;
}

/**
 * Creates or synchronizes a student's full EdTech profile in the PostgreSQL database.
 */
export async function syncStudentProfile(input: StudentSignupProfileInput) {
  try {
    const {
      userId,
      email,
      name,
      phone,
      age,
      gender,
      state,
      academicStage,
      targetExam,
      targetYear
    } = input;

    if (!email) {
      return { success: false, error: "Email is required" };
    }

    const parsedAge = age ? parseInt(String(age), 10) : null;

    const user = await prisma.user.upsert({
      where: { email: email.trim().toLowerCase() },
      update: {
        name: name?.trim() || "Student",
        phone: phone?.trim() || null,
        age: parsedAge && !isNaN(parsedAge) ? parsedAge : null,
        gender: gender || null,
        state: state || null,
        academicStage: academicStage || null,
        targetExam: targetExam || "SSC CGL (Tier 1)",
        targetYear: targetYear || "2027"
      },
      create: {
        id: userId || undefined,
        email: email.trim().toLowerCase(),
        name: name?.trim() || "Student",
        phone: phone?.trim() || null,
        age: parsedAge && !isNaN(parsedAge) ? parsedAge : null,
        gender: gender || null,
        state: state || null,
        academicStage: academicStage || null,
        targetExam: targetExam || "SSC CGL (Tier 1)",
        targetYear: targetYear || "2027",
        walletCoins: 100 // Welcome bonus coins for completing full registration!
      }
    });

    return { success: true, user };
  } catch (error: any) {
    console.error("Failed to sync student profile:", error);
    return { success: false, error: error?.message || "Failed to save profile details" };
  }
}
