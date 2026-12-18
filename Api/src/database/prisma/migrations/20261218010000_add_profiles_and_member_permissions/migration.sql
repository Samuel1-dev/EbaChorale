-- AlterTable
ALTER TABLE "choir_memberships"
ADD COLUMN "profile_id" UUID;

-- CreateTable
CREATE TABLE "choir_profiles" (
    "id" UUID NOT NULL,
    "choir_id" UUID,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "base_role" "ChoirRole" NOT NULL DEFAULT 'MEMBER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "choir_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "choir_profile_permissions" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "permission" TEXT NOT NULL,
    "is_granted" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "choir_profile_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_permission_overrides" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "permission" TEXT NOT NULL,
    "is_granted" BOOLEAN NOT NULL DEFAULT true,
    "assigned_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "membership_permission_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "choir_memberships_profile_id_idx" ON "choir_memberships"("profile_id");

-- CreateIndex
CREATE INDEX "choir_profiles_choir_id_is_active_idx" ON "choir_profiles"("choir_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "choir_profiles_choir_id_code_key" ON "choir_profiles"("choir_id", "code");

-- CreateIndex
CREATE INDEX "choir_profile_permissions_profile_id_idx" ON "choir_profile_permissions"("profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "choir_profile_permissions_profile_id_permission_key" ON "choir_profile_permissions"("profile_id", "permission");

-- CreateIndex
CREATE INDEX "membership_permission_overrides_choir_id_membership_id_idx" ON "membership_permission_overrides"("choir_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_permission_overrides_membership_id_permission_key" ON "membership_permission_overrides"("membership_id", "permission");

-- AddForeignKey
ALTER TABLE "choir_memberships" ADD CONSTRAINT "choir_memberships_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "choir_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_profiles" ADD CONSTRAINT "choir_profiles_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_profiles" ADD CONSTRAINT "choir_profiles_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_profile_permissions" ADD CONSTRAINT "choir_profile_permissions_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "choir_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "choir_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
