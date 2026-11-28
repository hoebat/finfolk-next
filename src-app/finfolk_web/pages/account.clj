(ns finfolk-web.pages.account
  (:require [finfolk-web.lib.seed :as seed]
            [finfolkdb.schema.site-review-contracts :as site-review]))
(defn site-save-action [operation]
  (assoc (seed/action operation) "payload-fields" ["id" "requestId" "version" "site"]
         "payload-pick" {"site" (mapv name (keys (:properties site-review/DOCUMENT)))}))

(def AUTH_ACTIONS
  (into {} (for [[key method] {"google" ["google"] "github" ["github"] "facebook" ["facebook"] "email" ["email"] "sign-up" ["auth" "signUp" "email"]
                               "refresh" ["refresh"] "reset" ["reset"] "reset-password" ["resetPassword"]
                               "verify" ["verify"] "verify-code" ["verifyCode"] "sign-out" ["signOut"]
                               "reauthenticate" ["reauthenticate"] "delete-account" ["deleteAccount"]}]
             [key {"method" method "check-error" (= key "sign-up")}])))
(def CORE_DEFINITIONS
  {"platform-status" {"routes" ["/admin"] "area" "member" "models" {"snapshot" (seed/read-model "platformStatus")} "actions" {}}
   "account" {"routes" ["/account"] "area" "member" "order" ["me" "status"]
               "models" {"me" (seed/read-model "me") "status" (seed/read-model "postStatus")}
               "actions" {} "auth-actions" AUTH_ACTIONS}
   "account-privacy" {"routes" ["/account/privacy"] "area" "member" "order" ["connections" "blocks"]
                       "models" {"connections" (seed/read-model "connections") "blocks" (seed/read-model "blocks")}
                       "actions" (into {} (for [op ["preferences" "connection" "block" "unblock"]] [op (seed/action op)]))
                       "auth-actions" AUTH_ACTIONS}
   "profile-setup" {"routes" [] "area" "member" "models" {"me" (seed/read-model "me")}
                    "actions" {"save" (seed/action "profileSetup")}}
   "account-identity" {"routes" [] "area" "member" "models" {"me" (seed/read-model "me")} "actions" {}}
   "account-checkin" {"routes" ["/account/checkin"] "area" "member"
                       "models" {"checkins" (seed/read-model "myCheckins")}
                       "actions" {"checkin" (seed/action "checkin") "remove" (seed/action "removeCheckin")}}
   "account-settings" {"routes" ["/account/settings" "/account/settings/profile" "/account/settings/privacy" "/account/settings/appearance" "/account/settings/account" "/account/settings/messaging" "/account/settings/instagram" "/account/settings/tiktok"] "area" "member" "models" {} "actions" {}
                        "adapters" ["theme" "offline-storage" "messaging-settings"]}
   "site-submissions" {"routes" ["/account/sites"] "area" "member"
                        "models" {"submissions" (seed/read-model "mySiteSubmissions")}
                        "actions" {"save" (site-save-action "siteSubmissionSave") "withdraw" (seed/action "siteSubmissionWithdraw")}}
   "site-review" {"routes" [] "area" "member" "loader" "site-review"
                   "models" {"sites" (seed/read-model "siteAdmin") "batch" (seed/read-model "siteImportDetail")}
                   "actions" {"save" (site-save-action "siteDraftSave") "publish" (seed/action "siteDraftPublish")
                              "reject" (seed/action "siteDraftReject") "stage" (seed/action "siteImportStage")
                              "publish-import" (seed/action "siteImportPublish")}}})

(def INTEGRATION_DEFINITIONS
 {"post-manager" {"routes" ["/account/posts"] "area" "member" "loader" "post-manager" "models" (into {} (for [op ["myPosts" "followedPosts"]] [op (seed/read-model op)])) "actions" (into {} (for [op ["post" "removePost"]] [op (seed/action op)]))}
  "trip-manager" {"routes" [] "area" "member" "models" (into {} (for [op ["tripList"]] [op (seed/read-model op)])) "actions" (into {} (for [op ["tripDives" "tripGet" "tripImportBatch" "tripImportBegin" "tripImportConfirm" "tripPreview" "tripPublish" "tripSave" "tripUnpublish"]] [op (seed/action op)]))}
  "instagram-discovery" {"routes" [] "area" "member" "loader" "instagram-discovery" "models" (into {} (for [op ["instagramStatus" "instagramMyPosts" "instagramDiscoveryInbox"]] [op (seed/read-model op)])) "actions" (into {} (for [op ["instagramBindMediaOwner" "instagramChoosePostBeach" "instagramDiscoveryRetry" "instagramHidePost" "instagramRemoveAllPosts" "instagramReviewPost" "instagramSharing" "instagramSuppressSource"]] [op (seed/action op)]))}
  "trip-report" {"routes" [] "area" "member" "models" (into {} (for [op []] [op (seed/read-model op)])) "actions" (into {} (for [op ["tripReport"]] [op (seed/action op)]))}
  "instagram-operator" {"routes" ["/admin/instagram"] "area" "member"
    "models" {"collection" (seed/read-model "pageInstagramConnection") "status" (seed/read-model "socialOperatorStatus") "event" (seed/read-model "socialOperatorEvent" {"id" "id"})}
    "actions" {"collection-save" (seed/action "pageInstagramConnect") "collection-pause" (seed/action "pageInstagramPause") "authorize" (seed/action "socialOperatorAuthorize") "activate" (seed/action "socialOperatorActivate")
               "pause" (seed/action "socialOperatorPause") "disconnect" (seed/action "socialOperatorDisconnect")
               "acceptance" (seed/action "socialOperatorAcceptance")}}
  "tiktok-operator" {"routes" ["/admin/tiktok"] "area" "member"
    "models" {"status" (seed/read-model "tiktokOperatorStatus") "event" (seed/read-model "tiktokOperatorEvent" {"id" "id"})}
    "actions" {"authorize" (seed/action "tiktokOperatorAuthorize") "activate" (seed/action "tiktokOperatorActivate")
               "pause" (seed/action "tiktokOperatorPause") "disconnect" (seed/action "tiktokOperatorDisconnect")
               "acceptance" (seed/action "tiktokOperatorAcceptance")}}
  "tiktok-comments-operator" {"routes" ["/admin/tiktok/comments"] "area" "member"
    "models" {"status" (seed/read-model "tiktokCommentsStatus") "event" (seed/read-model "tiktokCommentsEvent" {"id" "id"})}
    "actions" {"authorize" (seed/action "tiktokCommentsAuthorize") "activate" (seed/action "tiktokCommentsActivate")
               "pause" (seed/action "tiktokCommentsPause") "disconnect" (seed/action "tiktokCommentsDisconnect")
               "acceptance" (seed/action "tiktokCommentsAcceptance")}}
  "tiktok-linking" {"routes" ["/account/tiktok"] "area" "member"
    "models" {"state" (seed/read-model "tiktokAccount")}
    "actions" {"connect" (seed/action "tiktokCodeConnect") "disconnect" (seed/action "tiktokMemberDisconnect")}}
  "instagram-linking" {"routes" [] "area" "member"
    "models" {"state" (seed/read-model "instagramAccount")}
    "actions" {"connect" (seed/action "instagramCodeConnect") "disconnect" (seed/action "instagramMemberDisconnect")}}
  "instagram-tools" {"routes" ["/account/instagram"] "area" "member" "models" (into {} (for [op ["instagramStatus" "instagramActions" "invitationStatus" "instagramAdminInbox"]] [op (seed/read-model op)])) "actions" (into {} (for [op ["instagramCancel" "instagramConfirm" "instagramPointsConsent" "instagramReconcile" "instagramRetryEvent" "instagramReversePoints" "instagramReview" "invitationClaim"]] [op (seed/action op)])) "retired-actions" {"instagramVerify" "Use /connect in Instagram, then enter the code on FinFolk."}}
  "instagram-commands" {"routes" [] "area" "member" "models" (into {} (for [op ["instagramCommandStatus"]] [op (assoc (seed/read-model op) "activity" "Instagram comment commands")])) "actions" (into {} (for [op ["instagramCommandConfirm" "instagramCommandResolve" "instagramCommandReview" "instagramCommandVerify"]] [op (seed/action op)]))}
  "post-review" {"routes" [] "area" "member" "models" (into {} (for [op ["reviewPosts" "communityMetrics"]] [op (seed/read-model op (when (= op "reviewPosts") {"url" "url"}))])) "actions" (into {} (for [op ["resolvePostReport" "reviewPost"]] [op (seed/action op)]))}
  "trip-review" {"routes" [] "area" "member" "models" (into {} (for [op ["tripReviewInbox"]] [op (seed/read-model op)])) "actions" (into {} (for [op ["tripReview"]] [op (seed/action op)]))}
  "account-review" {"routes" ["/account/review"] "area" "member" "models" {} "actions" {} "adapters" ["site-review" "post-review" "trip-review"]}
  "account-integration" {"routes" [] "area" "member" "models" {"status" (seed/read-model "instagramDiscoveryStatus")} "actions" {}}
  "messaging-settings" {"routes" [] "area" "member" "loader" "messaging-settings"
    "models" {"state" (seed/read-model "messagingSettings") "events" (assoc (seed/read-model "messagingEvents") "defaults" {"limit" 25})}
    "actions" {"save" (seed/action "messagingSettingsSave") "authorize" (seed/action "messagingAuthorize") "retry" (seed/action "messagingEventRetry")}}})
(def DEFINITIONS (merge CORE_DEFINITIONS INTEGRATION_DEFINITIONS))
