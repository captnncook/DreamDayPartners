import type { Prisma } from "@prisma/client";

export const publicUserSelect = {
  id: true,
  name: true,
  role: true,
  avatar: true,
  vendorType: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export const selfUserSelect = {
  ...publicUserSelect,
  email: true,
  isPremium: true,
  premiumWeddingLimit: true,
  stripeCancelAtPeriodEnd: true,
  stripeCurrentPeriodEnd: true,
  emailNewMessage: true,
  emailNewTask: true,
  emailWeddingUpdate: true,
  emailWeeklyDigest: true,
} satisfies Prisma.UserSelect;

export type SelfUser = Prisma.UserGetPayload<{ select: typeof selfUserSelect }>;

export function toPublicUser({ id, name, role, avatar, vendorType }: PublicUser): PublicUser {
  return { id, name, role, avatar, vendorType };
}
