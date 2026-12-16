CREATE TYPE "public"."order_status" AS ENUM('pending', 'confirmed', 'needs_review', 'expired', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."order_payment_status" AS ENUM('unpaid', 'processing', 'paid', 'failed');--> statement-breakpoint
ALTER TYPE "public"."stock_adjustment_reason" ADD VALUE 'checkout_hold';--> statement-breakpoint
ALTER TYPE "public"."stock_adjustment_reason" ADD VALUE 'checkout_release';--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "order_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"order_id" uuid NOT NULL,
	"product_id" integer NOT NULL,
	"product_slug" text NOT NULL,
	"product_name" text NOT NULL,
	"sku" text NOT NULL,
	"color" text NOT NULL,
	"size" text NOT NULL,
	"image" jsonb,
	"unit_price_cents" integer NOT NULL,
	"quantity" integer NOT NULL,
	CONSTRAINT "order_items_order_id_product_id_size_unique" UNIQUE("order_id","product_id","size"),
	CONSTRAINT "order_items_unit_price_cents_non_negative" CHECK ("order_items"."unit_price_cents" >= 0),
	CONSTRAINT "order_items_quantity_range" CHECK ("order_items"."quantity" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"payment_status" "order_payment_status" DEFAULT 'unpaid' NOT NULL,
	"currency" text DEFAULT 'usd' NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"shipping_cents" integer DEFAULT 0 NOT NULL,
	"tax_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer NOT NULL,
	"amount_paid_cents" integer,
	"stripe_checkout_session_id" text,
	"stripe_payment_intent_id" text,
	"email" text,
	"shipping" jsonb,
	"reserved_until" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"stock_released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_stripe_checkout_session_id_unique" UNIQUE("stripe_checkout_session_id"),
	CONSTRAINT "orders_stripe_payment_intent_id_unique" UNIQUE("stripe_payment_intent_id"),
	CONSTRAINT "orders_currency_format" CHECK ("orders"."currency" ~ '^[a-z]{3}$'),
	CONSTRAINT "orders_amounts_non_negative" CHECK ("orders"."subtotal_cents" >= 0 and "orders"."shipping_cents" >= 0 and "orders"."tax_cents" >= 0
        and ("orders"."amount_paid_cents" is null or "orders"."amount_paid_cents" >= 0)),
	CONSTRAINT "orders_total_adds_up" CHECK ("orders"."total_cents" = "orders"."subtotal_cents" + "orders"."shipping_cents" + "orders"."tax_cents"),
	CONSTRAINT "orders_stripe_id_formats" CHECK (("orders"."stripe_checkout_session_id" is null or "orders"."stripe_checkout_session_id" like 'cs\_%')
        and ("orders"."stripe_payment_intent_id" is null or "orders"."stripe_payment_intent_id" like 'pi\_%')),
	CONSTRAINT "orders_paid_has_payment_details" CHECK (("orders"."payment_status" = 'paid') = ("orders"."paid_at" is not null)
        and ("orders"."payment_status" <> 'paid'
          or ("orders"."amount_paid_cents" is not null and "orders"."stripe_checkout_session_id" is not null))),
	CONSTRAINT "orders_confirmed_is_paid_in_full" CHECK ("orders"."status" <> 'confirmed'
        or ("orders"."payment_status" = 'paid' and "orders"."amount_paid_cents" = "orders"."total_cents"
          and "orders"."stripe_payment_intent_id" is not null)),
	CONSTRAINT "orders_status_matches_payment" CHECK (case "orders"."status"
        when 'pending' then "orders"."payment_status" in ('unpaid', 'processing')
        when 'expired' then "orders"."payment_status" = 'unpaid'
        when 'cancelled' then "orders"."payment_status" in ('unpaid', 'failed')
        else true end),
	CONSTRAINT "orders_stock_released_matches_status" CHECK (case "orders"."status"
        when 'pending' then "orders"."stock_released_at" is null
        when 'confirmed' then "orders"."stock_released_at" is null
        when 'expired' then "orders"."stock_released_at" is not null
        when 'cancelled' then "orders"."stock_released_at" is not null
        else true end)
);
--> statement-breakpoint
CREATE TABLE "stripe_events" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"order_id" uuid,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "stripe_events_id_format" CHECK ("stripe_events"."id" like 'evt\_%')
);
--> statement-breakpoint
ALTER TABLE "stock_adjustments" ADD COLUMN "order_id" uuid;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_items_product_id_size_idx" ON "order_items" USING btree ("product_id","size");--> statement-breakpoint
CREATE INDEX "orders_user_id_created_at_idx" ON "orders" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "orders_status_reserved_until_idx" ON "orders" USING btree ("status","reserved_until");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_one_pending_per_user" ON "orders" USING btree ("user_id") WHERE "orders"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "stripe_events_order_id_idx" ON "stripe_events" USING btree ("order_id");--> statement-breakpoint
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;