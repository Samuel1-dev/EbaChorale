-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('ANDROID', 'IOS', 'WEB', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED', 'COMPROMISED');

-- CreateEnum
CREATE TYPE "RefreshTokenStatus" AS ENUM ('ACTIVE', 'USED', 'REVOKED');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('EMAIL_VERIFICATION');

-- CreateEnum
CREATE TYPE "ChoirCode" AS ENUM ('FILS_D_ASAPH', 'ADONAI', 'MODERNE');

-- CreateEnum
CREATE TYPE "ChoirRole" AS ENUM ('PRESIDENT', 'TREASURER', 'SECRETARY', 'CONDUCTOR', 'SPIRITUAL_ADVISOR', 'MEMBER');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'LEFT');

-- CreateEnum
CREATE TYPE "FileCategory" AS ENUM ('PROFILE_PHOTO', 'CHOIR_PHOTO', 'SONG_AUDIO', 'ANNOUNCEMENT_ATTACHMENT', 'ABSENCE_ATTACHMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "StorageDriver" AS ENUM ('S3', 'LOCAL');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('PLANNED', 'ONGOING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CulteProgramStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('WEEKLY', 'BIWEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "RehearsalStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE');

-- CreateEnum
CREATE TYPE "AbsenceCode" AS ENUM ('SA', 'MNV', 'MV');

-- CreateEnum
CREATE TYPE "AbsenceDeclarationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ContributionMode" AS ENUM ('EXPECTED_PARTIAL_OR_FULL', 'FIXED_MANDATORY', 'FREE_PARTICIPATION');

-- CreateEnum
CREATE TYPE "ContributionCampaignStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AnnouncementPriority" AS ENUM ('NORMAL', 'IMPORTANT', 'URGENT');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('MEMBERSHIP_REQUEST', 'MEMBERSHIP_DECISION', 'ROLE_UPDATED', 'ANNOUNCEMENT', 'REHEARSAL_REMINDER', 'EVENT_REMINDER', 'CULTE_PUBLISHED', 'ABSENCE_DECISION', 'CONTRIBUTION_REMINDER', 'CONTRIBUTION_RECORDED', 'SYSTEM');

-- CreateTable
CREATE TABLE "stored_files" (
    "id" UUID NOT NULL,
    "object_key" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "category" "FileCategory" NOT NULL,
    "storage_driver" "StorageDriver" NOT NULL DEFAULT 'S3',
    "choir_id" UUID,
    "uploaded_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "gender" "Gender" NOT NULL,
    "password_hash" TEXT NOT NULL,
    "profile_photo_file_id" UUID,
    "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMP(3),
    "is_super_admin" BOOLEAN NOT NULL DEFAULT false,
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_otp_codes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "purpose" "OtpPurpose" NOT NULL DEFAULT 'EMAIL_VERIFICATION',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 5,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "invalidated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "invalidated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "device_type" "DeviceType" NOT NULL DEFAULT 'UNKNOWN',
    "device_info" TEXT,
    "ip_address" TEXT,
    "status" "SessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "revoked_reason" TEXT,
    "revoked_at" TIMESTAMP(3),
    "last_activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_token_records" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "status" "RefreshTokenStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_token_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "choirs" (
    "id" UUID NOT NULL,
    "code" "ChoirCode" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "photo_file_id" UUID,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "choirs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "choir_role_permissions" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "role" "ChoirRole" NOT NULL,
    "permission" TEXT NOT NULL,
    "is_granted" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "choir_role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "choir_memberships" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "choir_id" UUID NOT NULL,
    "member_name_snapshot" TEXT NOT NULL,
    "role" "ChoirRole" NOT NULL DEFAULT 'MEMBER',
    "status" "MembershipStatus" NOT NULL DEFAULT 'PENDING',
    "voice_part" TEXT,
    "bio" TEXT,
    "joined_at" TIMESTAMP(3),
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "choir_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "themes" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "themes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music_types" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "theme_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "music_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "song_templates" (
    "id" UUID NOT NULL,
    "choir_id" UUID,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "fields_schema" JSONB NOT NULL DEFAULT '[]',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "song_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "songs" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "template_id" UUID,
    "title" TEXT NOT NULL,
    "composer" TEXT,
    "is_known" BOOLEAN NOT NULL DEFAULT true,
    "lyrics" TEXT,
    "audio_file_id" UUID,
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "songs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repertoires" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "type_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "scale" TEXT,
    "lead" TEXT,
    "chorus" TEXT,
    "modulations" TEXT,
    "observations" TEXT,
    "custom_musical_fields" JSONB NOT NULL DEFAULT '{}',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repertoires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repertoire_songs" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "repertoire_id" UUID NOT NULL,
    "source_song_id" UUID,
    "title" TEXT NOT NULL,
    "composer" TEXT,
    "is_known" BOOLEAN NOT NULL DEFAULT true,
    "lyrics" TEXT,
    "audio_file_id" UUID,
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "scale" TEXT,
    "lead" TEXT,
    "chorus" TEXT,
    "modulations" TEXT,
    "observations" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "added_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repertoire_songs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "status" "EventStatus" NOT NULL DEFAULT 'PLANNED',
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMP(3),
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_rubrics" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_rubrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_program_items" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "event_rubric_id" UUID NOT NULL,
    "repertoire_id" UUID,
    "repertoire_song_id" UUID,
    "song_id" UUID,
    "event_title_snapshot" TEXT NOT NULL,
    "event_date_snapshot" TIMESTAMP(3) NOT NULL,
    "rubric_title_snapshot" TEXT NOT NULL,
    "title_snapshot" TEXT NOT NULL,
    "lyrics_snapshot" TEXT,
    "musical_info_snapshot" JSONB NOT NULL DEFAULT '{}',
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_program_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culte_rubric_templates" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "culte_rubric_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culte_programs" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "culte_date" TIMESTAMP(3) NOT NULL,
    "location" TEXT,
    "notes" TEXT,
    "status" "CulteProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "culte_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culte_program_rubrics" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "culte_program_id" UUID NOT NULL,
    "source_template_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "culte_program_rubrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "culte_program_items" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "culte_program_id" UUID NOT NULL,
    "culte_program_rubric_id" UUID NOT NULL,
    "repertoire_id" UUID,
    "repertoire_song_id" UUID,
    "song_id" UUID,
    "title_snapshot" TEXT NOT NULL,
    "musical_info_snapshot" JSONB NOT NULL DEFAULT '{}',
    "position" INTEGER NOT NULL DEFAULT 0,
    "added_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "culte_program_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rehearsal_schedules" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "day_of_week" INTEGER NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "location" TEXT,
    "frequency" "RecurrenceFrequency" NOT NULL DEFAULT 'WEEKLY',
    "starts_on" TIMESTAMP(3) NOT NULL,
    "ends_on" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rehearsal_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rehearsals" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "schedule_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "is_manual" BOOLEAN NOT NULL DEFAULT true,
    "status" "RehearsalStatus" NOT NULL DEFAULT 'SCHEDULED',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rehearsals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "rehearsal_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "absence_code" "AbsenceCode",
    "is_justified" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "marked_by_id" UUID,
    "marked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "absence_declarations" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "rehearsal_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "attachment_file_id" UUID,
    "status" "AbsenceDeclarationStatus" NOT NULL DEFAULT 'PENDING',
    "assigned_code" "AbsenceCode" NOT NULL DEFAULT 'SA',
    "decision_comment" TEXT,
    "decided_by_id" UUID,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "absence_declarations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "absence_decision_history" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "declaration_id" UUID,
    "attendance_record_id" UUID,
    "previous_status" "AbsenceDeclarationStatus",
    "new_status" "AbsenceDeclarationStatus" NOT NULL,
    "previous_code" "AbsenceCode",
    "new_code" "AbsenceCode" NOT NULL,
    "comment" TEXT,
    "actor_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "absence_decision_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contribution_campaigns" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "mode" "ContributionMode" NOT NULL,
    "expected_amount" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "due_date" TIMESTAMP(3),
    "status" "ContributionCampaignStatus" NOT NULL DEFAULT 'OPEN',
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contribution_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contribution_payments" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "payment_method" TEXT,
    "reference" TEXT,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contribution_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "choir_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "priority" "AnnouncementPriority" NOT NULL DEFAULT 'NORMAL',
    "attachment_file_id" UUID,
    "published_by_id" UUID,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "token" TEXT NOT NULL,
    "platform" "DeviceType" NOT NULL DEFAULT 'ANDROID',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "choir_id" UUID,
    "announcements_enabled" BOOLEAN NOT NULL DEFAULT true,
    "rehearsals_enabled" BOOLEAN NOT NULL DEFAULT true,
    "events_enabled" BOOLEAN NOT NULL DEFAULT true,
    "cultes_enabled" BOOLEAN NOT NULL DEFAULT true,
    "contributions_enabled" BOOLEAN NOT NULL DEFAULT true,
    "attendance_enabled" BOOLEAN NOT NULL DEFAULT true,
    "push_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "choir_id" UUID,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "sent_push_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "request_id" TEXT,
    "actor_user_id" UUID,
    "choir_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_object_key_key" ON "stored_files"("object_key");

-- CreateIndex
CREATE INDEX "stored_files_choir_id_category_idx" ON "stored_files"("choir_id", "category");

-- CreateIndex
CREATE INDEX "stored_files_uploaded_by_id_idx" ON "stored_files"("uploaded_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "users_is_super_admin_idx" ON "users"("is_super_admin");

-- CreateIndex
CREATE INDEX "email_otp_codes_user_id_purpose_created_at_idx" ON "email_otp_codes"("user_id", "purpose", "created_at");

-- CreateIndex
CREATE INDEX "email_otp_codes_expires_at_idx" ON "email_otp_codes"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_expires_at_idx" ON "password_reset_tokens"("user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_refresh_token_hash_key" ON "sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_status_idx" ON "sessions"("user_id", "status");

-- CreateIndex
CREATE INDEX "sessions_family_id_idx" ON "sessions"("family_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_token_records_token_hash_key" ON "refresh_token_records"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_token_records_session_id_status_idx" ON "refresh_token_records"("session_id", "status");

-- CreateIndex
CREATE INDEX "refresh_token_records_family_id_idx" ON "refresh_token_records"("family_id");

-- CreateIndex
CREATE UNIQUE INDEX "choirs_code_key" ON "choirs"("code");

-- CreateIndex
CREATE UNIQUE INDEX "choirs_name_key" ON "choirs"("name");

-- CreateIndex
CREATE INDEX "choir_role_permissions_choir_id_role_idx" ON "choir_role_permissions"("choir_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "choir_role_permissions_choir_id_role_permission_key" ON "choir_role_permissions"("choir_id", "role", "permission");

-- CreateIndex
CREATE INDEX "choir_memberships_choir_id_status_idx" ON "choir_memberships"("choir_id", "status");

-- CreateIndex
CREATE INDEX "choir_memberships_choir_id_role_idx" ON "choir_memberships"("choir_id", "role");

-- CreateIndex
CREATE INDEX "choir_memberships_user_id_idx" ON "choir_memberships"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "choir_memberships_user_id_choir_id_key" ON "choir_memberships"("user_id", "choir_id");

-- CreateIndex
CREATE INDEX "themes_choir_id_idx" ON "themes"("choir_id");

-- CreateIndex
CREATE UNIQUE INDEX "themes_choir_id_name_key" ON "themes"("choir_id", "name");

-- CreateIndex
CREATE INDEX "music_types_choir_id_theme_id_idx" ON "music_types"("choir_id", "theme_id");

-- CreateIndex
CREATE UNIQUE INDEX "music_types_choir_id_theme_id_name_key" ON "music_types"("choir_id", "theme_id", "name");

-- CreateIndex
CREATE INDEX "song_templates_choir_id_idx" ON "song_templates"("choir_id");

-- CreateIndex
CREATE INDEX "songs_choir_id_title_idx" ON "songs"("choir_id", "title");

-- CreateIndex
CREATE INDEX "songs_choir_id_is_known_idx" ON "songs"("choir_id", "is_known");

-- CreateIndex
CREATE INDEX "repertoires_choir_id_type_id_idx" ON "repertoires"("choir_id", "type_id");

-- CreateIndex
CREATE INDEX "repertoire_songs_choir_id_repertoire_id_position_idx" ON "repertoire_songs"("choir_id", "repertoire_id", "position");

-- CreateIndex
CREATE INDEX "repertoire_songs_source_song_id_idx" ON "repertoire_songs"("source_song_id");

-- CreateIndex
CREATE INDEX "events_choir_id_is_deleted_starts_at_idx" ON "events"("choir_id", "is_deleted", "starts_at");

-- CreateIndex
CREATE INDEX "event_rubrics_choir_id_event_id_position_idx" ON "event_rubrics"("choir_id", "event_id", "position");

-- CreateIndex
CREATE INDEX "event_program_items_choir_id_event_id_event_rubric_id_posit_idx" ON "event_program_items"("choir_id", "event_id", "event_rubric_id", "position");

-- CreateIndex
CREATE INDEX "culte_rubric_templates_choir_id_is_active_position_idx" ON "culte_rubric_templates"("choir_id", "is_active", "position");

-- CreateIndex
CREATE INDEX "culte_programs_choir_id_culte_date_idx" ON "culte_programs"("choir_id", "culte_date");

-- CreateIndex
CREATE INDEX "culte_program_rubrics_choir_id_culte_program_id_position_idx" ON "culte_program_rubrics"("choir_id", "culte_program_id", "position");

-- CreateIndex
CREATE INDEX "culte_program_items_choir_id_culte_program_id_culte_program_idx" ON "culte_program_items"("choir_id", "culte_program_id", "culte_program_rubric_id", "position");

-- CreateIndex
CREATE INDEX "rehearsal_schedules_choir_id_is_active_idx" ON "rehearsal_schedules"("choir_id", "is_active");

-- CreateIndex
CREATE INDEX "rehearsals_choir_id_starts_at_idx" ON "rehearsals"("choir_id", "starts_at");

-- CreateIndex
CREATE INDEX "attendance_records_choir_id_membership_id_idx" ON "attendance_records"("choir_id", "membership_id");

-- CreateIndex
CREATE INDEX "attendance_records_choir_id_rehearsal_id_status_idx" ON "attendance_records"("choir_id", "rehearsal_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_rehearsal_id_membership_id_key" ON "attendance_records"("rehearsal_id", "membership_id");

-- CreateIndex
CREATE INDEX "absence_declarations_choir_id_status_idx" ON "absence_declarations"("choir_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "absence_declarations_rehearsal_id_membership_id_key" ON "absence_declarations"("rehearsal_id", "membership_id");

-- CreateIndex
CREATE INDEX "absence_decision_history_choir_id_declaration_id_created_at_idx" ON "absence_decision_history"("choir_id", "declaration_id", "created_at");

-- CreateIndex
CREATE INDEX "contribution_campaigns_choir_id_status_idx" ON "contribution_campaigns"("choir_id", "status");

-- CreateIndex
CREATE INDEX "contribution_payments_choir_id_campaign_id_idx" ON "contribution_payments"("choir_id", "campaign_id");

-- CreateIndex
CREATE INDEX "contribution_payments_choir_id_membership_id_idx" ON "contribution_payments"("choir_id", "membership_id");

-- CreateIndex
CREATE INDEX "announcements_choir_id_is_archived_is_pinned_published_at_idx" ON "announcements"("choir_id", "is_archived", "is_pinned", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");

-- CreateIndex
CREATE INDEX "device_tokens_user_id_is_active_idx" ON "device_tokens"("user_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_choir_id_key" ON "notification_preferences"("user_id", "choir_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "notifications_choir_id_created_at_idx" ON "notifications"("choir_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_choir_id_created_at_idx" ON "audit_logs"("choir_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_profile_photo_file_id_fkey" FOREIGN KEY ("profile_photo_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_otp_codes" ADD CONSTRAINT "email_otp_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_token_records" ADD CONSTRAINT "refresh_token_records_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choirs" ADD CONSTRAINT "choirs_photo_file_id_fkey" FOREIGN KEY ("photo_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_role_permissions" ADD CONSTRAINT "choir_role_permissions_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_memberships" ADD CONSTRAINT "choir_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_memberships" ADD CONSTRAINT "choir_memberships_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "choir_memberships" ADD CONSTRAINT "choir_memberships_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "themes" ADD CONSTRAINT "themes_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "themes" ADD CONSTRAINT "themes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_types" ADD CONSTRAINT "music_types_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_types" ADD CONSTRAINT "music_types_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_types" ADD CONSTRAINT "music_types_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "song_templates" ADD CONSTRAINT "song_templates_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "song_templates" ADD CONSTRAINT "song_templates_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs" ADD CONSTRAINT "songs_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs" ADD CONSTRAINT "songs_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "song_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs" ADD CONSTRAINT "songs_audio_file_id_fkey" FOREIGN KEY ("audio_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs" ADD CONSTRAINT "songs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoires" ADD CONSTRAINT "repertoires_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoires" ADD CONSTRAINT "repertoires_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "music_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoires" ADD CONSTRAINT "repertoires_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs" ADD CONSTRAINT "repertoire_songs_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs" ADD CONSTRAINT "repertoire_songs_repertoire_id_fkey" FOREIGN KEY ("repertoire_id") REFERENCES "repertoires"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs" ADD CONSTRAINT "repertoire_songs_source_song_id_fkey" FOREIGN KEY ("source_song_id") REFERENCES "songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs" ADD CONSTRAINT "repertoire_songs_audio_file_id_fkey" FOREIGN KEY ("audio_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs" ADD CONSTRAINT "repertoire_songs_added_by_id_fkey" FOREIGN KEY ("added_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rubrics" ADD CONSTRAINT "event_rubrics_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_rubrics" ADD CONSTRAINT "event_rubrics_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_program_items" ADD CONSTRAINT "event_program_items_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_program_items" ADD CONSTRAINT "event_program_items_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_program_items" ADD CONSTRAINT "event_program_items_event_rubric_id_fkey" FOREIGN KEY ("event_rubric_id") REFERENCES "event_rubrics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_program_items" ADD CONSTRAINT "event_program_items_repertoire_id_fkey" FOREIGN KEY ("repertoire_id") REFERENCES "repertoires"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_program_items" ADD CONSTRAINT "event_program_items_repertoire_song_id_fkey" FOREIGN KEY ("repertoire_song_id") REFERENCES "repertoire_songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_program_items" ADD CONSTRAINT "event_program_items_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_rubric_templates" ADD CONSTRAINT "culte_rubric_templates_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_rubric_templates" ADD CONSTRAINT "culte_rubric_templates_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_programs" ADD CONSTRAINT "culte_programs_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_programs" ADD CONSTRAINT "culte_programs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_rubrics" ADD CONSTRAINT "culte_program_rubrics_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_rubrics" ADD CONSTRAINT "culte_program_rubrics_culte_program_id_fkey" FOREIGN KEY ("culte_program_id") REFERENCES "culte_programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_rubrics" ADD CONSTRAINT "culte_program_rubrics_source_template_id_fkey" FOREIGN KEY ("source_template_id") REFERENCES "culte_rubric_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_culte_program_id_fkey" FOREIGN KEY ("culte_program_id") REFERENCES "culte_programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_culte_program_rubric_id_fkey" FOREIGN KEY ("culte_program_rubric_id") REFERENCES "culte_program_rubrics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_repertoire_id_fkey" FOREIGN KEY ("repertoire_id") REFERENCES "repertoires"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_repertoire_song_id_fkey" FOREIGN KEY ("repertoire_song_id") REFERENCES "repertoire_songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "culte_program_items" ADD CONSTRAINT "culte_program_items_added_by_id_fkey" FOREIGN KEY ("added_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rehearsal_schedules" ADD CONSTRAINT "rehearsal_schedules_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rehearsal_schedules" ADD CONSTRAINT "rehearsal_schedules_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rehearsals" ADD CONSTRAINT "rehearsals_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rehearsals" ADD CONSTRAINT "rehearsals_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "rehearsal_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rehearsals" ADD CONSTRAINT "rehearsals_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_rehearsal_id_fkey" FOREIGN KEY ("rehearsal_id") REFERENCES "rehearsals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "choir_memberships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_marked_by_id_fkey" FOREIGN KEY ("marked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_declarations" ADD CONSTRAINT "absence_declarations_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_declarations" ADD CONSTRAINT "absence_declarations_rehearsal_id_fkey" FOREIGN KEY ("rehearsal_id") REFERENCES "rehearsals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_declarations" ADD CONSTRAINT "absence_declarations_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "choir_memberships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_declarations" ADD CONSTRAINT "absence_declarations_attachment_file_id_fkey" FOREIGN KEY ("attachment_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_declarations" ADD CONSTRAINT "absence_declarations_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_decision_history" ADD CONSTRAINT "absence_decision_history_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_decision_history" ADD CONSTRAINT "absence_decision_history_declaration_id_fkey" FOREIGN KEY ("declaration_id") REFERENCES "absence_declarations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_decision_history" ADD CONSTRAINT "absence_decision_history_attendance_record_id_fkey" FOREIGN KEY ("attendance_record_id") REFERENCES "attendance_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "absence_decision_history" ADD CONSTRAINT "absence_decision_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contribution_campaigns" ADD CONSTRAINT "contribution_campaigns_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contribution_campaigns" ADD CONSTRAINT "contribution_campaigns_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contribution_payments" ADD CONSTRAINT "contribution_payments_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contribution_payments" ADD CONSTRAINT "contribution_payments_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "contribution_campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contribution_payments" ADD CONSTRAINT "contribution_payments_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "choir_memberships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contribution_payments" ADD CONSTRAINT "contribution_payments_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_attachment_file_id_fkey" FOREIGN KEY ("attachment_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_published_by_id_fkey" FOREIGN KEY ("published_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_choir_id_fkey" FOREIGN KEY ("choir_id") REFERENCES "choirs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
