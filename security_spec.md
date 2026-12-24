# Security Specification — Bean Arena (ساحة الفاصوليا)

## 1. Data Invariants
1. **Owner-Only Private Progression (`players/{playerId}`)**: Only an authenticated, email-verified user whose `request.auth.uid == playerId` may read (`get`) or write (`create`, `update`) their own profile document. Collection `list` on `players` is strictly denied (`false`) to prevent cross-player enumeration.
2. **Immutable Identity & Creation Timestamp**: `uid` must equal `request.auth.uid` on creation and never change (`incoming().uid == existing().uid`). `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must always equal `request.time`.
3. **Strict Schema & Bounded Payloads**: No unapproved ("shadow/ghost") keys are permitted on creation (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly`). All strings, numbers, maps, and arrays (`own.size() <= 120`, `ch.l.size() <= 3`, bounded `controllerCfg`) are strictly type- and bounds-checked.
4. **Public Leaderboard PII Isolation (`leaderboard/{playerId}`)**: The public leaderboard collection contains zero PII (no email, phone, or address) and requires `isSignedIn()` + `resource.data.isPublic == true` for list queries, while writes remain strictly restricted to the verified owner (`playerId == request.auth.uid`).
5. **1v1 Online Soccer Room Authority (`soccerRooms/{roomId}`)**:
   - Only verified users may create rooms (`hostUid == request.auth.uid`, `guestUid == null`, `status == 'waiting'`).
   - Collection `list` is restricted to `resource.data.status == 'waiting'` for signed-in matchmaking/code lookup.
   - Only one verified non-host user may join a waiting room (`guestUid` transitions `null -> request.auth.uid`, `status` transitions `'waiting' -> 'playing'`).
   - During play, the host may only update `state`, `status`, `rtcOffer`, `rtcHostIce` (max 24 candidates, max 512 chars), and `updatedAt`; the guest may only update `guestInput`, `status`, `rtcAnswer`, `rtcGuestIce` (max 24 candidates, max 512 chars), and `updatedAt`. Once `status == 'finished'`, further updates are locked.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Read (`players/other_uid`)**: Authenticated user A tries `get` on `players/userB`.
2. **Collection Enumeration (`players` `list`)**: Authenticated user runs `getDocs(collection(db, 'players'))`.
3. **Unauthenticated Write**: Anonymous/signed-out request attempts `create` on `players/uid` or `soccerRooms/room1`.
4. **Unverified Email Write**: Token with `email_verified: false` attempts `create` on `players/uid` or `soccerRooms/room1`.
5. **Identity Spoofing**: User A creates `players/userA` with `{ uid: "userB", ... }` or `soccerRooms/r1` with `{ hostUid: "userB" }`.
6. **Shadow/Ghost Field Injection (Create)**: User A creates `players/userA` with extra field `isAdmin: true`.
7. **Shadow/Ghost Field Injection (Update)**: User A updates `players/userA` adding `role: "moderator"`.
8. **Immutable Field Tampering**: User A updates `createdAt` or `uid` on an existing `players/userA` or `hostUid` on `soccerRooms/r1`.
9. **Client Timestamp Forgery**: User sets `updatedAt` to a client-chosen past/future Date instead of `serverTimestamp()`.
10. **Denial-of-Wallet Resource Poisoning**: User submits a 10KB `displayName`, `own` array exceeding 120 entries, or oversized `state`/`guestInput` maps.
11. **Room Hijacking**: Guest attempts to overwrite `state` or `hostUid` on `soccerRooms/r1`, or third-party tries to overwrite an active room.
12. **Leaderboard Hijack**: User A attempts to update `leaderboard/userB` or list `leaderboard` without authentication or with `isPublic == false`.
