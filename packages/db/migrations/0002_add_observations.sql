CREATE TABLE "metrics" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"frequency" text NOT NULL,
	"coverage" text NOT NULL,
	"seasonally_adjusted" boolean NOT NULL,
	"source_name" text NOT NULL,
	"source_url" text NOT NULL,
	CONSTRAINT "metrics_frequency" CHECK ("metrics"."frequency" in ('weekly', 'monthly', 'quarterly', 'annual')),
	CONSTRAINT "metrics_coverage" CHECK ("metrics"."coverage" in ('metro', 'nation'))
);
--> statement-breakpoint
CREATE TABLE "observations" (
	"metric_id" text NOT NULL,
	"geography_code" text NOT NULL,
	"period_start" date NOT NULL,
	"value" numeric NOT NULL,
	"retrieved_on" date NOT NULL,
	CONSTRAINT "observations_metric_id_geography_code_period_start_pk" PRIMARY KEY("metric_id","geography_code","period_start"),
	CONSTRAINT "observations_value_is_a_number" CHECK ("observations"."value" not in ('NaN', 'Infinity', '-Infinity'))
);
--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_metric_id_metrics_id_fk" FOREIGN KEY ("metric_id") REFERENCES "public"."metrics"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observations" ADD CONSTRAINT "observations_geography_code_geographies_code_fk" FOREIGN KEY ("geography_code") REFERENCES "public"."geographies"("code") ON DELETE no action ON UPDATE no action;