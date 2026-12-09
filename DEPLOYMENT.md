# TopRank AI production on Railway

The production web service is TopRankAI. The public origin is https://toprankai.online. The application uses Node 22 and a separate PostgreSQL service.

## Release

1. Run `npm ci`, `npm run prisma:generate`, `npm run typecheck`, `npm test` and `npm run build`.
2. Check the current database backup and review pending migrations. Production uses `npm run prisma:deploy` before starting the new release. Review schema deletions or data conversions separately.
3. Push the verified release to the branch connected to the Railway service. Confirm the deployed commit in Railway and check `/api/live`, `/api/health` and `/api/auth/readiness` on the production origin.
4. For rollback, redeploy the previous working commit. Confirm it supports the current database schema. Restore a snapshot into a separate service before considering any replacement of production data.

## Checkout

Set these variables on the production web service in Railway. Keep all secret values server-side.

| Variable | Value |
| --- | --- |
| RAZORPAY_KEY_ID | Live Razorpay key ID |
| RAZORPAY_KEY_SECRET | Secret paired with that ID |
| RAZORPAY_WEBHOOK_SECRET | Independent random secret matching the merchant webhook |
| RAZORPAY_STANDARD_PLAN_ID | Monthly INR plan charging ₹1,649 |
| RAZORPAY_PRO_PLAN_ID | Monthly INR plan charging ₹4,999 |
| RAZORPAY_CHECKOUT_ENABLED | Use true to accept new purchases after the webhook and plan settings are verified |

Use the merchant's live webhook at `https://toprankai.online/api/webhooks/razorpay`. Subscribe to `order.paid` for credit packs, `subscription.charged` and subscription lifecycle events for monthly plans, and `refund.processed` for refunds. Keep `payment_link.paid`, `payment_link.cancelled` and `payment_link.expired` for existing payment links. The wallet records the accepted terms and opens Razorpay Standard Checkout with the server-created order or subscription ID. Wallet settlement checks the captured payment with Razorpay and reconciles repeated callbacks and webhooks against the stored payment ID.

Subscriptions authorize up to twelve monthly charges. Learners can stop future charges from their wallet. Use the merchant dashboard for approved refunds. Wallet reconciliation uses the provider's cumulative refunded amount. For a missing payment, locate the receipt by Razorpay payment ID and check webhook delivery before retrying the event.

When restricting the live key by IP, deploy the web service with static outbound IPv4 enabled. Add every assigned IPv4 address to the live-key whitelist and update it when moving regions. Keep the inbound webhook URL public over HTTPS.

## Authentication and operations

Configure `APP_URL` for the public HTTPS origin and set `AUTH_RATE_LIMIT_STORE=postgres` for shared authentication throttling. Set the Resend sender and credentials using the names in `.env.example`. The policy-review flag records the operator's actual review of the account policy.

Railway schedules daily and weekly database snapshots. To verify recovery, restore a recent snapshot into a new isolated service, query its migration history, then remove the temporary service and volume. The scheduled GitHub Actions workflow **Production health** checks web availability, database connectivity and authentication readiness. GitHub notification preferences determine who receives workflow failures.
