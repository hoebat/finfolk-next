(ns finfolkdb.fn.user.user-media-import
  "Private imported-media reads and owner-controlled edits."
  (:require [lang.core :as l]))
(l/script :postgres
 {:require [[postgres.core :as pg]
            [finfolkdb.fn.user.user-account :as account]
            [finfolkdb.common.type-media-import :as media]
            [finfolkdb.common.type-social-account :as social]
            [finfolkdb.common.type-system-base :as system]
            [finfolkdb.common.type-user :as users]
            [finfolkdb.common.type-logbook-base :as book]
            [finfolkdb.common.type-messaging-base :as messaging]]
  :static {:application ["finfolk-entity"] :all {:schema ["finfolk_rpc"]}}})
(defn.pg ^{:- [:jsonb]} imported-media-row [:jsonb item]
 (return (pg/jsonb-build-object "id" (:-> item "id") "platform" (:-> item "platform")
  "url" (:-> item "url") "kind" (:-> item "kind") "day" (:-> item "day")
  "postedAt" (/ (:bigint (:->> item "posted_at")) 1000)
  "beachId" (:-> item "site_id") "locationName" (:-> item "location_name")
  "notes" (:-> item "notes") "candidates" (:-> item "candidates"))))
(defn.pg ^{:- [:jsonb]} ret-media-inbox [:uuid i-actor]
 [:perform (account/ret-account i-actor)]
 (let [rows (pg/t:select media/MediaImport {:where {:owner i-actor :status "active" :session nil} :order-by [:time-created :id] :order-sort :desc :limit 100})
       result (:jsonb "[]") item nil
       connections (pg/t:select social/SocialConnection {:where {:user i-actor :status "active"} :returning #{:id :account :identity-version :provider-data}})
       connection nil (:boolean connected) false (:boolean collecting) false (:boolean verified) false]
  [:for connection :in :select (pg/jsonb-array-elements (pg/coalesce connections (:jsonb "[]")))
   (loop [] (let [social-account (pg/t:get social/SocialAccount {:where {:id (:uuid (:->> connection "account_id")) :provider "instagram"} :returning #{:id :provider}})
                  identity (pg/t:get messaging/MessagingIdentity {:where {:social-account (:uuid (:->> connection "account_id"))} :returning #{:account}})
                  box (pg/t:get messaging/MessagingAccount {:where {:id (:uuid (:->> identity "account_id")) :provider "instagram"} :returning #{:id :provider :mode :enabled-commands}})]
    (when (and [social-account :is-not-null] [box :is-not-null])
     (:= connected true)
     (:= collecting (and (not= (:->> box "mode") "disabled") (pg/jsonb-exists (:-> box "enabled_commands") "import")))
     (:= verified (== (:->> (:-> (:-> connection "provider_data") "instagramComment") "identityVersion") (:->> connection "identity_version"))))))]
  [:for item :in :select (pg/jsonb-array-elements (pg/coalesce rows (:jsonb "[]")))
   (loop [] (:= result (|| result (pg/jsonb-build-array (-/imported-media-row item)))))]
  (return (pg/jsonb-build-object "items" result "limit" 100 "instagram"
    (pg/jsonb-build-object "connected" connected "collecting" collecting "ownerVerified" (pg/coalesce verified false))))))
(defn.pg ^{:- [:jsonb]} update-imported-media [:uuid i-actor :uuid i-item-id :jsonb i-values]
 [:perform (account/ret-account i-actor)]
 (let [old (pg/t:get media/MediaImport {:where {:id i-item-id :owner i-actor :status "active"} :for [:update]})
       op (system/op-fn "edit-media-import" i-actor (:jsonb "{}"))]
  (when (or [old :is-null] [(:->> old "session_id") :is-not-null]) [:raise-exception "Unassigned import required"])
  (when (or (> (pg/length (pg/coalesce (:->> i-values "notes") "")) 10000)
            (> (pg/length (pg/coalesce (:->> i-values "locationName") "")) 160)) [:raise-exception "Import details too long"])
  (let [saved (pg/t:update media/MediaImport {:where {:id i-item-id :owner i-actor}
    :set {:notes (pg/coalesce (:->> i-values "notes") "") :location-name (pg/coalesce (:->> i-values "locationName") "")
          :day (:date (nullif (:->> i-values "day") ""))
          :site (:uuid (nullif (:->> i-values "beachId") "")) :edited true} :track op})]
   (return (-/imported-media-row saved)))))
(defn.pg ^{:- [:jsonb]} hide-imported-media [:uuid i-actor :uuid i-item-id]
 [:perform (account/ret-account i-actor)]
 (let [old (pg/t:get media/MediaImport {:where {:id i-item-id :owner i-actor} :for [:update]})
       op (system/op-fn "hide-media-import" i-actor (:jsonb "{}"))]
  (when [old :is-null] [:raise-exception "Import unavailable"])
  (let [saved (pg/t:update media/MediaImport {:where {:id i-item-id :owner i-actor} :set {:status "hidden"} :track op})]
   (return (pg/jsonb-build-object "ok" true)))))

(defn.pg ^{:- [:jsonb]} assign-imported-media [:uuid i-actor :uuid i-item-id :uuid i-session-id :uuid i-assignment-key :boolean i-consent]
 [:perform (#{"pg_advisory_xact_lock"} (#{"hashtextextended"} (:text i-actor) 0))]
 [:perform (account/ret-account i-actor)]
 (let [item (pg/t:get media/MediaImport {:where {:id i-item-id :owner i-actor :status "active"} :for [:update]})
       session (pg/t:get book/DiveSession {:where {:id i-session-id :owner i-actor} :returning #{:*/standard :detail} :for [:update]})
       op (system/op-fn "assign-media-import" i-actor (:jsonb "{}"))]
  (when (or [item :is-null] [session :is-null] [i-assignment-key :is-null]) [:raise-exception "Owned import and session required"])
  (when [(:->> item "session_id") :is-not-null]
   (when (and (== (:->> item "session_id") (:text i-session-id)) (== (:->> item "assignment_key") (:text i-assignment-key)))
    (return (pg/jsonb-build-object "id" i-session-id)))
   [:raise-exception "Import is already assigned"])
  (when (== (:->> (:-> session "detail") "visibility") "public")
   (let [member (pg/t:get users/User {:where {:id i-actor :deleted false} :returning #{:email-verified}})]
    (when (not (pg/coalesce (:boolean (:->> member "email_verified")) false)) [:raise-exception "Verify your email before sharing imported posts"])))
  (when (and (== (:->> (:-> session "detail") "visibility") "public") (not (pg/coalesce i-consent false)))
   [:raise-exception "Confirm sharing this original post link"])
  (let [links (pg/coalesce (:-> (:-> session "detail") "linkedMedia") (:jsonb "[]"))
        next-detail (|| (:-> session "detail") (pg/jsonb-build-object "linkedMedia"
         (|| links (pg/jsonb-build-array (pg/jsonb-build-object "id" (:-> item "id") "platform" (:-> item "platform") "url" (:-> item "url") "kind" (:-> item "kind"))))))
        saved (pg/t:update book/DiveSession {:where {:id i-session-id :owner i-actor} :set {:detail next-detail} :track op})
        rev (pg/t:get system/Rev {:where {:id (:uuid (:->> session "rev_id"))}})
        (:integer v-version) (+ (:int (:->> rev "index")) 1)
        revised (pg/t:update system/Rev {:where {:id (:uuid (:->> session "rev_id"))} :set {:current next-detail :index v-version} :track op})
        history (pg/t:insert system/RevLog {:class-table "DiveSession" :class-context "Global" :rev (:uuid (:->> session "rev_id")) :version v-version :deltas next-detail} {:track op})
        audit (pg/t:insert system/AuditLog {:class-table "DiveSession" :class-context "Global" :audit (:uuid (:->> session "audit_id")) :entry (pg/jsonb-build-object "event" "assign-import")} {:track op})
        assigned (pg/t:update media/MediaImport {:where {:id i-item-id :owner i-actor} :set {:session i-session-id :assignment-key i-assignment-key} :track op})]
   (return (pg/jsonb-build-object "id" i-session-id)))))
