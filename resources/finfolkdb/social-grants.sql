-- Trusted native social adapter privileges. Install explicitly on a fresh schema.
BEGIN;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='finfolk_social') THEN CREATE ROLE finfolk_social NOLOGIN NOINHERIT; END IF; END $$;
GRANT USAGE ON SCHEMA finfolk,finfolk_rpc TO finfolk_social;
GRANT SELECT,INSERT,UPDATE ON finfolk."SocialAccount",finfolk."SocialConnection",finfolk."SocialConnectionProof",finfolk."SocialSource",finfolk."SocialSuppressedSource",finfolk."SocialAction",finfolk."SocialDiscovery",finfolk."SocialDiscoveryReport",finfolk."SocialCommand",finfolk."SocialEvent",finfolk."SocialRateLimit",finfolk."MediaImport",finfolk."Audit",finfolk."AuditLog",finfolk."Op",finfolk."MessagingIdentity",finfolk."MessagingConversation",finfolk."MessagingMessage",finfolk."MessagingReceipt",finfolk."MessagingAudit",finfolk."MessagingOutbox",finfolk."MessagingAccount" TO finfolk_social;
DO $$ BEGIN IF to_regclass('finfolk."DirectoryListing"') IS NOT NULL THEN
GRANT SELECT ON finfolk."DirectoryListing",finfolk."AccessRole" TO finfolk_social;
GRANT UPDATE(id) ON finfolk."DirectoryListing" TO finfolk_social;
GRANT INSERT,UPDATE ON finfolk."AccessRole" TO finfolk_social;
END IF; END $$;
GRANT DELETE ON finfolk."SocialRateLimit",finfolk."Audit",finfolk."SocialAction",finfolk."SocialCommand",finfolk."SocialConnectionProof",finfolk."SocialEvent",finfolk."MessagingOutbox",finfolk."MessagingMessage",finfolk."MessagingAudit" TO finfolk_social;
GRANT SELECT ON finfolk."MessagingAccount",finfolk."User",finfolk."UserBlock",finfolk."SocialPost" TO finfolk_social;
GRANT EXECUTE ON FUNCTION finfolk.as_jsonb(jsonb),finfolk.as_bounded_text(text,integer,integer),finfolk.as_bounded_integer(integer,integer,integer),finfolk.op_fn(text,uuid,jsonb),finfolk.is_user_active(uuid),finfolk.is_user_blocked(uuid,uuid),finfolk.as_iso_time(bigint),finfolk_rpc.receive_message(uuid,uuid,jsonb),finfolk_rpc.ret_messaging_account(uuid,uuid),finfolk_rpc.record_messaging_audit(uuid,uuid,text,uuid),finfolk_rpc.ret_social_post_public(uuid,uuid) TO finfolk_social;
DO $$ DECLARE f record; BEGIN FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='finfolk_rpc' AND p.proname IN ('ret_next_instagram_event','process_selected_social_event','refresh_instagram_import','ret_instagram_import_connection','commit_instagram_import','ret_social_page_claim_proof','prepare_social_page_claim','complete_social_page_claim','activate_social_comments','record_social_comment_acceptance','lock_social_member','ret_social_operator_event','ret_social_operator_health','record_social_acceptance','activate_social_inbox','scrub_social_content','purge_social_diagnostics','ret_social_redemption_replay','ret_social_member_connection','ret_social_redemption_proof','prepare_social_redemption','complete_social_redemption','new_social_operation','ret_social_adapter_scope','social_delivery_result','record_social_delivery_audit','social_delivery_policy_error','claim_social_delivery','confirm_social_delivery','complete_social_delivery','reconcile_social_work','social_member_allowed','social_rollout_error','social_work_policy_error','expire_social_action','enqueue_social_action','finish_social_command_reply','claim_social_action','complete_social_action','reserve_social_rate','redeem_social_connection','disconnect_social_connection','invalidate_social_personal_work','retire_social_code_deliveries','receive_social_event','process_social_event','reserve_social_command_rate','social_command_registry','parse_social_command','social_command_help','social_public_reply','receive_social_message','resolve_social_member','begin_social_message_proof','create_social_audit','record_social_audit','insert_social_account','begin_social_proof','verify_social_proof','connect_social_account','set_social_sharing','disconnect_social_account','insert_social_discovery','publish_social_discovery','ret_social_discovery_public') LOOP EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO finfolk_social',f.signature); END LOOP; END $$;
-- Grant finfolk_social only to a dedicated trusted server login.
COMMIT;
DO $page$ BEGIN IF to_regclass('finfolk."PageInstagramSource"') IS NOT NULL THEN

GRANT SELECT ON finfolk."UserRole" TO finfolk_directory;
GRANT SELECT,INSERT,UPDATE ON finfolk."PageInstagramSource",finfolk."PageInstagramPost" TO finfolk_directory;
GRANT EXECUTE ON FUNCTION finfolk_rpc.page_instagram_manager(uuid,uuid),finfolk_rpc.page_instagram_source_valid(finfolk."PageInstagramSource"),finfolk_rpc.directory_instagram_operation(text,jsonb) TO finfolk_directory;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='finfolk_social') THEN CREATE ROLE finfolk_social NOLOGIN NOINHERIT;END IF;END $$;
GRANT USAGE ON SCHEMA finfolk,finfolk_rpc TO finfolk_social;
GRANT SELECT,INSERT,UPDATE ON finfolk."PageInstagramConnection",finfolk."PageInstagramSource",finfolk."PageInstagramPost" TO finfolk_social;
GRANT SELECT ON finfolk."DirectoryListing",finfolk."User",finfolk."UserRole",finfolk."AccessRole" TO finfolk_social;
GRANT EXECUTE ON FUNCTION finfolk_rpc.page_instagram_manager(uuid,uuid),finfolk_rpc.page_instagram_source_valid(finfolk."PageInstagramSource"),finfolk_rpc.claim_page_instagram_sources(),finfolk_rpc.ingest_page_instagram_post(uuid,uuid,integer,text,jsonb) TO finfolk_social;

END IF; END $page$;
