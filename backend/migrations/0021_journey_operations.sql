CREATE SCHEMA workflow;
CREATE TABLE workflow.operations (
    user_id uuid NOT NULL DEFAULT identity.current_user_id() REFERENCES identity.users(id),
    operation text NOT NULL,
    request_key uuid NOT NULL,
    request_hash text NOT NULL,
    response jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, operation, request_key)
);
ALTER TABLE workflow.operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow.operations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON workflow.operations USING (user_id = identity.current_user_id()) WITH CHECK (user_id = identity.current_user_id());
GRANT USAGE ON SCHEMA workflow TO buywise_tenant;
GRANT SELECT, INSERT ON workflow.operations TO buywise_tenant;
