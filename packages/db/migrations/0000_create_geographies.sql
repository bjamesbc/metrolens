CREATE TABLE "geographies" (
	"code" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"states" text[] NOT NULL,
	"metro_code" text,
	"is_principal" boolean NOT NULL,
	CONSTRAINT "geographies_kind" CHECK ("geographies"."kind" in ('nation', 'metro', 'division')),
	CONSTRAINT "geographies_code" CHECK (case when "geographies"."kind" = 'nation' then "geographies"."code" = 'US' else "geographies"."code" ~ '^[0-9]{5}$' end),
	CONSTRAINT "geographies_only_the_nation_has_no_states" CHECK (("geographies"."kind" = 'nation') = (cardinality("geographies"."states") = 0)),
	CONSTRAINT "geographies_only_divisions_have_a_metro" CHECK (("geographies"."kind" = 'division') = ("geographies"."metro_code" is not null)),
	CONSTRAINT "geographies_only_divisions_are_principal" CHECK ("geographies"."kind" = 'division' or not "geographies"."is_principal")
);
--> statement-breakpoint
ALTER TABLE "geographies" ADD CONSTRAINT "geographies_metro_code_geographies_code_fk" FOREIGN KEY ("metro_code") REFERENCES "public"."geographies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "geographies_one_principal_per_metro" ON "geographies" USING btree ("metro_code") WHERE "geographies"."is_principal";