DROP POLICY "comments_all_own" ON "comments" CASCADE;--> statement-breakpoint
DROP POLICY "comments_select_published_visible_author" ON "comments" CASCADE;--> statement-breakpoint
DROP POLICY "user_roles_select_own" ON "user_roles" CASCADE;--> statement-breakpoint
DROP POLICY "user_roles_admin_select" ON "user_roles" CASCADE;--> statement-breakpoint
CREATE POLICY "comments_select" ON "comments" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("comments"."user_id" = (select app.current_user_id()) or ("comments"."moderation_status" = 'published' and app.current_user_id() is not null and not exists (select 1 from app.comment_hidden_author_ids() h(id) where h.id = "comments"."user_id")));--> statement-breakpoint
CREATE POLICY "comments_insert_own" ON "comments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("comments"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "comments_update_own" ON "comments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("comments"."user_id" = (select app.current_user_id())) WITH CHECK ("comments"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "comments_delete_own" ON "comments" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("comments"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "user_roles_select" ON "user_roles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("user_roles"."user_id" = (select app.current_user_id()) or (select app.is_admin()));