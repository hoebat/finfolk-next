(ns finfolkdb.fn.social.social-imports
 "Native Instagram import identity preflight and atomic persistence."
 (:require [lang.core :as l]))
(l/script :postgres
 {:require [[postgres.core :as pg]
            [finfolkdb.common.type-social-account :as accounts]
            [finfolkdb.common.type-messaging-base :as messaging]
            [finfolkdb.common.type-media-import :as media]
            [finfolkdb.common.type-social-workflow :as workflow]
            [finfolkdb.fn.social.social-policy :as policy]]
  :static {:application ["finfolk-entity"] :all {:schema ["finfolk_rpc"]}}})
(defn.pg ret-instagram-import-connection [:uuid i-application :uuid i-inbox :text i-commenter :text i-handle]
 (let [box (pg/t:get messaging/MessagingAccount {:where {:id i-inbox :application i-application :provider "instagram"}})
       (:text v-namespace) (:text (pg/jsonb-build-array "instagram" i-application i-inbox))
       rows (pg/t:select accounts/SocialConnection {:where {:status "active"}})
       row nil result nil]
  (when [box :is-null] (return nil))
  [:for row :in :select (pg/jsonb-array-elements (pg/coalesce rows (:jsonb "[]")))
   (loop []
    (let [account (pg/t:get accounts/SocialAccount {:where {:id (:uuid (:->> row "account_id")) :provider "instagram" :namespace v-namespace}})
          binding (:-> (:-> row "provider_data") "instagramComment")]
     (when (and [account :is-not-null] (policy/social-member-allowed box (:uuid (:->> row "user_id")))
       (or (== (pg/lower (:->> account "handle")) (pg/lower i-handle))
           (and (== (:->> binding "commenterId") i-commenter) (== (:->> binding "namespace") v-namespace))))
      (when [result :is-not-null] (return nil))
      (:= result (pg/jsonb-build-object "id" (:-> row "id") "userId" (:-> row "user_id") "status" "active"
       "identityVersion" (:-> row "identity_version") "generation" (:-> row "generation")
       "inboxGeneration" (:-> box "generation") "senderId" (:-> account "external_id") "namespace" v-namespace)))))]
  (return result)))
(defn.pg ^{:- [:text]} commit-instagram-import [:uuid i-inbox :uuid i-actor :jsonb i-proof :jsonb i-source :jsonb op]
 (let [connection (pg/t:get accounts/SocialConnection {:where {:id (:uuid (:->> i-proof "connectionId")) :user i-actor :status "active"} :for [:update]})
       box (pg/t:get messaging/MessagingAccount {:where {:id i-inbox :provider "instagram"}})
       (:bigint now) (pg/time-us)
       (:text v-namespace) (:->> i-proof "dmNamespace")]
  (let [(:text v-key) ""]
   [:for v-key :in :select (pg/jsonb-array-elements-text (:jsonb "[\"connectionId\",\"identityVersion\",\"connectionGeneration\",\"inboxGeneration\",\"checkedAt\",\"commenterId\",\"handle\",\"dmSenderId\",\"dmNamespace\",\"commentNamespace\"]"))
    (loop [] (when (or (not (pg/jsonb-exists i-proof v-key)) (== (:-> i-proof v-key) (:jsonb "null"))) [:raise-exception "Incomplete import identity evidence"]))])
  (let [(:text v-key) ""]
   [:for v-key :in :select (pg/jsonb-array-elements-text (:jsonb "[\"identityNamespace\",\"sentAt\",\"deadline\",\"commentAuthorId\",\"commentAuthorUsername\",\"mediaOwnerUsername\",\"mediaId\",\"url\",\"kind\"]"))
    (loop [] (when (or (not (pg/jsonb-exists i-source v-key)) (== (:-> i-source v-key) (:jsonb "null"))) [:raise-exception "Incomplete Instagram source"]))])
  (when (or (not (pg/coalesce (#{"regexp_like"} (:->> i-source "mediaId") "^[0-9]{1,40}$") false))
            (not (pg/coalesce (#{"regexp_like"} (:->> i-source "url") "^https://www[.]instagram[.]com/(p|reel)/[A-Za-z0-9_-]+/$") false))
            (> (pg/length (pg/coalesce (:->> i-source "notes") "")) 10000)) [:raise-exception "Invalid Instagram source"])
  (when (or [connection :is-null] [box :is-null]
       (== (:->> box "mode") "disabled")
       (not (pg/jsonb-exists (:-> box "enabled_commands") "import"))
       (and (== (:->> box "mode") "pilot") (not (pg/jsonb-exists (:-> box "pilot_sender_ids") (:->> i-proof "dmSenderId"))))
       (not= v-namespace (:text (pg/jsonb-build-array "instagram" (:->> box "application_id") (:text i-inbox))))
       (not= (:->> i-source "identityNamespace") (#{"concat"} "instagram-graph:" (:->> box "account_id")))
       (not= (:->> i-proof "commentNamespace") (:->> i-source "identityNamespace"))
       (<= (* (:bigint (:->> i-source "deadline")) 1000) now)
       (and [(:->> (:-> (:-> box "checks") "socialActivation") "activatedAt") :is-not-null]
            (< (* (:bigint (:->> i-source "sentAt")) 1000) (- (:bigint (:->> (:-> (:-> box "checks") "socialActivation") "activatedAt")) 1000000)))
       (not (policy/social-member-allowed box i-actor))
       (not= (:->> connection "identity_version") (:->> i-proof "identityVersion"))
       (not= (:integer (:->> connection "generation")) (:integer (:->> i-proof "connectionGeneration")))
       (not= (:integer (:->> box "generation")) (:integer (:->> i-proof "inboxGeneration")))
       (> (- now (* (:bigint (:->> i-proof "checkedAt")) 1000)) 30000000)
       (> (* (:bigint (:->> i-proof "checkedAt")) 1000) (+ now 1000000))
       (not= (:->> i-source "commentAuthorId") (:->> i-proof "commenterId"))
       (not= (:->> i-source "commentAuthorUsername") (:->> i-proof "handle"))
       (not= (:->> i-source "mediaOwnerUsername") (:->> i-proof "handle")))
   [:raise-exception "Instagram import identity changed"])
  (let [account (pg/t:get accounts/SocialAccount {:where {:id (:uuid (:->> connection "account_id")) :namespace v-namespace :external-id (:->> i-proof "dmSenderId") :provider "instagram"}})]
   (when [account :is-null] [:raise-exception "Instagram import connection changed"]))
  [:perform (#{"pg_advisory_xact_lock"} (#{"hashtextextended"} (#{"concat"} (:text i-actor) ":instagram:" (:->> i-source "mediaId")) 0))]
  (let [old (pg/t:get media/MediaImport {:where {:owner i-actor :platform "instagram" :provider-namespace v-namespace :provider-id (:->> i-source "mediaId")}})]
   (when [old :is-not-null] (return "This post has already been processed. Check your FinFolk inbox.")))
  (let [item (pg/t:insert media/MediaImport {:owner i-actor :connection (pg/id connection) :provider-namespace v-namespace
        :platform "instagram" :provider-id (:->> i-source "mediaId") :url (:->> i-source "url") :kind (:->> i-source "kind")
        :posted-at (* (:bigint (:->> i-source "postedAt")) 1000)
        :day (:date (#{"timezone"} "UTC" (#{"to_timestamp"} (/ (:numeric (:->> i-source "postedAt")) 1000)))) :notes (pg/coalesce (:->> i-source "notes") "")} {:track op})
        bound (pg/t:update accounts/SocialConnection {:where {:id (pg/id connection)} :set {:provider-data
         (|| (:-> connection "provider_data") (pg/jsonb-build-object "instagramComment"
           (pg/jsonb-build-object "commenterId" (:->> i-proof "commenterId") "namespace" v-namespace "identityVersion" (:->> i-proof "identityVersion"))))} :track op})]
   (return "Added to your FinFolk inbox."))))
(defn.pg ret-next-instagram-event [:uuid i-application :uuid i-inbox]
 (let [box (pg/t:get messaging/MessagingAccount {:where {:id i-inbox :application i-application :provider "instagram"}})
       event (pg/t:get workflow/SocialEvent {:where {:inbox i-inbox :status "queued"} :order-by [:time-created :id] :order-sort :asc})]
  (when (or [box :is-null] [event :is-null]) (return nil))
  (return (pg/jsonb-build-object "id" (:-> event "id") "payload" (:-> event "payload")))))
(defn.pg ^{:- [:boolean]} refresh-instagram-import [:uuid i-application :uuid i-inbox :uuid i-event-id :jsonb i-envelope :jsonb op]
 (let [box (pg/t:get messaging/MessagingAccount {:where {:id i-inbox :application i-application :provider "instagram"}})
       event (pg/t:get workflow/SocialEvent {:where {:id i-event-id :inbox i-inbox :status "queued"} :for [:update]})
       o-payload (:-> event "payload")]
  (when (or [box :is-null] [event :is-null]) (return false))
  (when [i-envelope :is-null]
   (let [expired (pg/t:update workflow/SocialEvent {:where {:id i-event-id} :set {:status "expired" :error "import_identity_unavailable" :payload (- o-payload "importSource" "importProof")} :track op})] (return false)))
  (when (or (not= (:->> o-payload "senderId") (:->> i-envelope "senderId"))
        (not= (:->> o-payload "messageId") (:->> i-envelope "messageId"))
        (not= (:->> o-payload "mediaId") (:->> i-envelope "mediaId"))
        (not= (:->> o-payload "url") (:->> i-envelope "url"))) [:raise-exception "Import receipt identity changed"])
  (let [updated (pg/t:update workflow/SocialEvent {:where {:id i-event-id}
    :set {:payload (|| o-payload (pg/jsonb-build-object "importSource" (:-> i-envelope "importSource") "importProof" (:-> i-envelope "importProof")))} :track op})]
   (return true))))
