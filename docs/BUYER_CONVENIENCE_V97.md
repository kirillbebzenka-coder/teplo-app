# Buyer convenience and readability v97

Scope: the first three proposed buyer features (saved addresses, repeat order and current order stages), clearer key information across customer/courier/dispatcher/venue screens, and compact motion. The remaining four proposals are not implemented in this release.

## Saved addresses

The profile has a collapsed address book. Signed-in users can add/edit/delete labeled addresses, and explicitly choose one at checkout. Recipient, phone, locality, street, house and apartment are copied; order comments/payment are retained. Checkout can explicitly save an address. No silent default address or guessed locality. Addresses live in the account rather than device storage.

`public.teplo_buyer_addresses` has authenticated owner-only SELECT/INSERT/UPDATE/DELETE RLS, an ownership check on updates and server constraints. No staff override or anonymous grant. UI clears address rows and pending repeat confirmations on account change; stale responses cannot repaint private data. Migration file version matches the applied Supabase migration.

## Repeat order

Expanded completed/cancelled history has one repeat button. The original order is re-read with customer ownership filtering and RLS; current public products/shops supply names, availability and prices. Missing goods and changed prices are shown before explicit replacement of the cart. The historical order/snapshots stay unchanged. Real shop checkout stays disabled, quantities remain capped at 20, failed checks preserve the cart, and a new request ID is created only through the existing checkout path. Repeat does not submit an order or reuse historical pricing/address/comments.

## Current order

A compact five-stage strip uses existing server status and persisted kitchen readiness. The progress RPC adds only kitchen confirmation/preparation-ready fields and retains its owner guard and all old fields. Preparation and delivery are separate: no guessed end-to-end ETA, no three-minute escalation implementation. Delivery deadline remains server-stored and starts after pickup; full delivery timer behavior is unchanged. Finished orders remain compact history. State data failures use a conservative update message. Auth identity epochs prevent stale in-flight history results after account change.

## Readability and motion

Shared CSS strengthens addresses, phone numbers, order items and amounts without changing staff colors/layout. It is linked to current buyer, courier, dispatcher, venue and supported older pages. Short page/tab entrances, cross-document view transitions where supported, and press feedback respect reduced-motion preferences. No animation is applied to order rows on each polling refresh.

## Verification

Local syntax, buyer model/UI, checkout-network, comments, role navigation, courier/card/controller, dispatcher/controller, theme and all workflow suites. SQL rollback suites: address CRUD/foreign-owner denial, checkout → kitchen confirmation → queue → claim → pickup → delivery → single earnings/retry, access/roles, multiline comments, persisted delivery times and courier issues.

An existing courier-issue fixture assumed automatic kitchen confirmation. It now explicitly confirms its disposable order and creates slot capacity inside the rollback transaction; production auto-confirm stays disabled. Supabase advisors found no new address-book issue; existing security-definer API/password-protection advisories are outside this change.

CI, Pages and deployed assets must finish before availability is claimed. Live browser review covers public buyer flow and read-only staff previews. Physical phones and a signed-in UI walkthrough on the owner's devices remain to be checked.

Release follow-up v98: page entrance uses opacity only so fixed navigation keeps the viewport as its containing block. All affected entry links/module/cache versions were advanced together to avoid re-entering cached v97 HTML through internal navigation.
