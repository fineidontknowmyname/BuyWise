CREATE TABLE finance.reported_savings (
    user_id uuid PRIMARY KEY DEFAULT identity.current_user_id() REFERENCES identity.users(id),
    account_id uuid NOT NULL,
    UNIQUE (user_id, account_id),
    FOREIGN KEY (user_id, account_id) REFERENCES finance.accounts(user_id, id)
);
CREATE TABLE finance.savings_adjustments (
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    user_id uuid NOT NULL DEFAULT identity.current_user_id(),
    account_id uuid NOT NULL,
    delta_paise bigint NOT NULL CHECK (delta_paise BETWEEN -2000000000000 AND 2000000000000 AND delta_paise <> 0),
    occurred_on date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, account_id) REFERENCES finance.reported_savings(user_id, account_id)
);
ALTER TABLE finance.reported_savings ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance.reported_savings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON finance.reported_savings USING (user_id = identity.current_user_id()) WITH CHECK (user_id = identity.current_user_id());
ALTER TABLE finance.savings_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance.savings_adjustments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON finance.savings_adjustments USING (user_id = identity.current_user_id()) WITH CHECK (user_id = identity.current_user_id());
GRANT SELECT, INSERT ON finance.reported_savings, finance.savings_adjustments TO buywise_tenant;
CREATE INDEX savings_adjustment_account_date ON finance.savings_adjustments(user_id, account_id, occurred_on);
ALTER TABLE goals.funding DROP CONSTRAINT funding_amount_paise_check;
ALTER TABLE goals.funding DROP CONSTRAINT funding_funding_kind_check;
ALTER TABLE goals.funding ADD CONSTRAINT funding_amount_kind_check CHECK (
    (funding_kind IN ('topup', 'contribution') AND amount_paise BETWEEN 1 AND 1000000000000)
    OR (funding_kind = 'release' AND amount_paise BETWEEN -1000000000000 AND -1)
);
