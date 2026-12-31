-- Security review F11: the contract confirmation (Section 312f BGB) is sent
-- once per subscription. The primary key makes the claim atomic: when Stripe
-- delivers checkout.session.completed twice at the same time, only one
-- delivery can insert the row and send. A failed send deletes the row again
-- so the next delivery of the event retries.
CREATE TABLE `contract_confirmations` (
  `subscription_id` VARCHAR(255) NOT NULL,
  `claimed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `sent_at` DATETIME(3) NULL,
  PRIMARY KEY (`subscription_id`)
);
