-- Fixes Supabase security advisor findings for project ivgqqoeozcvzbjpyrpdr:
--   rls_disabled_in_public / sensitive_columns_exposed
-- Every table in `public` is auto-exposed by Supabase's PostgREST API unless RLS
-- is enabled, regardless of app-level auth. The app connects via Prisma using the
-- `postgres` role (BYPASSRLS in Supabase), so enabling RLS with no policies blocks
-- the public REST API while leaving Prisma/NextAuth access untouched.

ALTER TABLE "Department" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Report" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Image" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Comment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StatusHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Feedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Personnel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TaskSchedule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonnelAssignment" ENABLE ROW LEVEL SECURITY;
