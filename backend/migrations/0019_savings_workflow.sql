ALTER TABLE goals.plan_revisions ADD COLUMN first_saving_on date;
ALTER TABLE goals.funding ADD COLUMN funding_kind text NOT NULL DEFAULT 'topup'
    CHECK (funding_kind IN ('topup', 'contribution'));
