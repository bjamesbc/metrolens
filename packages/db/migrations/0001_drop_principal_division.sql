ALTER TABLE "geographies" DROP CONSTRAINT "geographies_only_divisions_are_principal";--> statement-breakpoint
DROP INDEX "geographies_one_principal_per_metro";--> statement-breakpoint
ALTER TABLE "geographies" DROP COLUMN "is_principal";