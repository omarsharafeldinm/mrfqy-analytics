-- Mrfqy ID: stable account key from OIDC `sub`
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "mrfqy_sub" VARCHAR(128);

CREATE UNIQUE INDEX IF NOT EXISTS "user_mrfqy_sub_key" ON "user"("mrfqy_sub");