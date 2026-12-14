CREATE TABLE "ProcessItem" (
	"id" bigint PRIMARY KEY,
	"createdAt" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"processId" bigint NOT NULL,
	"workspaceId" bigint NOT NULL,
	"kind" text NOT NULL,
	"entityId" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Process" (
	"id" bigint PRIMARY KEY,
	"createdAt" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"workspaceId" bigint NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"color" text DEFAULT 'blue' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "ProcessItem_processId_kind_entityId_key" ON "ProcessItem" ("processId","kind","entityId");--> statement-breakpoint
CREATE INDEX "ProcessItem_workspaceId_kind_entityId_idx" ON "ProcessItem" ("workspaceId","kind","entityId");--> statement-breakpoint
CREATE INDEX "Process_workspaceId_idx" ON "Process" ("workspaceId");--> statement-breakpoint
ALTER TABLE "ProcessItem" ADD CONSTRAINT "ProcessItem_processId_Process_id_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "ProcessItem" ADD CONSTRAINT "ProcessItem_workspaceId_Workspace_id_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "Process" ADD CONSTRAINT "Process_workspaceId_Workspace_id_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;