# BIG BOSS Firestore Security Specification

## 1. Data Invariants
1. Public visitors can read only the active published site document (`published_site/current`) and media metadata (`uploaded_media/{mediaId}`).
2. Only verified administrator accounts (`request.auth.token.email == 'mohinkhan59127@gmail.com' && request.auth.token.email_verified == true` OR listed in `admins/{uid}`) may read/write drafts (`draft_site`), write published snapshots (`published_site`), manage version history (`published_versions`), or modify media catalog (`uploaded_media`).
3. Ordinary signed-in visitors cannot self-promote to admin or create records in `admins/{uid}`.
4. Document IDs must strictly match `^[a-zA-Z0-9_\-]+$` and stay within 128 characters.
5. Published documents must contain required structural keys (`schemaVersion`, `version`, `publishedAt`, `publishedBy`, `siteSettings`, `mainBoxes`, `contentPages`, `contentSections`) and exact allowlisted keys only — preventing shadow-field injection.
6. Version history snapshots (`published_versions`) are strictly immutable after creation (no client overwrite or deletion except by verified admin).
7. `publishedBy` / `updatedBy` / `uploadedBy` must match `request.auth.uid` on every create/update.
8. Zero PII (`passwordHash`, `secret`, `token`) may ever be stored in public collections.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/published_site/current` with modified numbers.
2. Signed-in non-admin user updating `/published_site/current`.
3. Spoofed email claim matching admin with `email_verified: false` writing `/draft_site/current`.
4. Authenticated non-admin reading `/draft_site/current`.
5. Authenticated non-admin listing `/published_versions`.
6. Non-admin creating `/admins/{ownUid}` with `role: "owner"`.
7. Admin writing `/published_site/current` with shadow field `isVerified: true`.
8. Admin creating `/published_site/current` with mismatched `publishedBy: "other-uid"`.
9. Oversized document ID (1,500 chars) targeting `/uploaded_media/{junkId}`.
10. Admin writing `/uploaded_media/bad` with `url: "javascript:alert(1)"` or > 512 chars.
11. Unauthenticated user deleting `/uploaded_media/img1`.
12. Non-admin reading `/admins/{adminUid}` to enumerate administrators.
