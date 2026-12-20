-- Remove choir.code (ChoirCode enum) and chorale profiles (choir_profiles, choir_profile_permissions, choir_memberships.profile_id)

ALTER TABLE "choir_memberships" DROP CONSTRAINT IF EXISTS "choir_memberships_profile_id_fkey";
DROP INDEX IF EXISTS "choir_memberships_profile_id_idx";
ALTER TABLE "choir_memberships" DROP COLUMN IF EXISTS "profile_id";

DROP TABLE IF EXISTS "choir_profile_permissions";
DROP TABLE IF EXISTS "choir_profiles";

DROP INDEX IF EXISTS "choirs_code_key";
ALTER TABLE "choirs" DROP COLUMN IF EXISTS "code";
DROP TYPE IF EXISTS "ChoirCode";
