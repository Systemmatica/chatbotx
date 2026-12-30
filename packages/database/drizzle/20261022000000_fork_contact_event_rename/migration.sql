-- Fork-only. Upstream introduces its own "ContactActivity" table,
-- "contactActivityType" enum (20261023001528) and "Tag"."color" (20261127194918).
-- Ours keep their data under names upstream does not use, before those run.
ALTER TABLE "ContactActivity" RENAME TO "ContactEvent";--> statement-breakpoint
ALTER TABLE "ContactEvent" RENAME CONSTRAINT "ContactActivity_pkey" TO "ContactEvent_pkey";--> statement-breakpoint
ALTER TABLE "ContactEvent" RENAME CONSTRAINT "ContactActivity_workspaceId_Workspace_id_fkey" TO "ContactEvent_workspaceId_Workspace_id_fkey";--> statement-breakpoint
ALTER TABLE "ContactEvent" RENAME CONSTRAINT "ContactActivity_contactId_Contact_id_fkey" TO "ContactEvent_contactId_Contact_id_fkey";--> statement-breakpoint
ALTER TABLE "ContactEvent" RENAME CONSTRAINT "ContactActivity_actorUserId_User_id_fkey" TO "ContactEvent_actorUserId_User_id_fkey";--> statement-breakpoint
ALTER INDEX "ContactActivity_contactId_createdAt_idx" RENAME TO "ContactEvent_contactId_createdAt_idx";--> statement-breakpoint
ALTER INDEX "ContactActivity_workspaceId_idx" RENAME TO "ContactEvent_workspaceId_idx";--> statement-breakpoint
ALTER TYPE "contactActivityType" RENAME TO "contactEventType";--> statement-breakpoint
ALTER TYPE "contactActivityActorType" RENAME TO "contactEventActorType";--> statement-breakpoint
ALTER TABLE "Tag" RENAME COLUMN "color" TO "forkColor";
