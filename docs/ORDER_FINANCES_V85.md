# Order totals and courier earnings (v85)

The completed partner order contained 1070 UAH of goods plus a saved 65 UAH delivery fee (1135 total). Its delivery job independently contained an obsolete 200 UAH test quote and 89 UAH reward.

New test checkouts snapshot the approved delivery fee and courier reward: city 89/65, dachi 99/75, nearby 139/115. Kitchen confirmation copies the saved order fee and reward to the delivery job. Global quote changes and idempotent retries do not reprice submitted orders. Existing orders, jobs and earnings are unchanged.

The courier reads goods, delivery, total, expected payment method and test status from the source order through a verified, owner/staff/assigned-courier scoped RPC. The reward remains separate. Completed order totals are compact disclosure rows. Missing goods totals are explicitly unknown. Neither delivery completion nor the selected payment method confirms payment.

Checkout estimates respond to the selected locality; without a locality they show a preliminary minimum. Real deliveries and payments remain disabled. No settlement ledger or payment processor is introduced.
