CREATE TABLE finance.expense_imports (
    id uuid PRIMARY KEY DEFAULT uuidv7(),
    user_id uuid NOT NULL DEFAULT identity.current_user_id() REFERENCES identity.users(id),
    fingerprint text NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{64}$'),
    filename text NOT NULL CHECK (char_length(filename) BETWEEN 1 AND 200),
    format text NOT NULL CHECK (format IN ('csv', 'pdf', 'image')),
    status text NOT NULL DEFAULT 'review' CHECK (status IN ('review', 'partial', 'confirmed', 'reversed', 'discarded')),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    rows jsonb NOT NULL CHECK (jsonb_typeof(rows) = 'array' AND jsonb_array_length(rows) BETWEEN 1 AND 200),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, fingerprint),
    UNIQUE (user_id, id)
);

CREATE INDEX expense_import_history ON finance.expense_imports (user_id, created_at DESC, id);
ALTER TABLE finance.expense_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance.expense_imports FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON finance.expense_imports
    USING (user_id = identity.current_user_id()) WITH CHECK (user_id = identity.current_user_id());
GRANT SELECT, INSERT ON finance.expense_imports TO buywise_tenant;
GRANT UPDATE (rows, status, revision, updated_at) ON finance.expense_imports TO buywise_tenant;
