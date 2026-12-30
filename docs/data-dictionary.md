# Osprey Quest: data dictionary

`prisma/schema.prisma` is the authority for what exists today. This page also describes entities planned for later phases.

**Not built yet:** ParentProfile, CounselorAssignment, WeeklyChallenge, ContentItem, Event, InstitutionSettings. Trails also have no prerequisites, call to action, repeat policy, or time limit yet.

Conventions: IDs are random and carry no meaning. Times are stored in UTC and shown in the institution's time zone. **PII** marks data that identifies a person. Entities marked **+** are additions to §13 of the spec.

## Identity

| Entity | Key fields | Rules |
|---|---|---|
| User | id, name (the display name) **PII**, email **PII**, emailVerified, role, onboardedAt, status (active, suspended, deleted), timestamps | Email unique. One role per user |
| Account + | userId, provider, password hash | Managed by Better Auth. Hash never leaves the server |
| Session + | userId, token, expiresAt, IP address **PII**, user agent | Managed by Better Auth. Deleted on suspension |
| Verification + | identifier **PII**, token, expiresAt | Email verification and password reset |
| RateLimit + | key, count, window | Stored in the database, not memory |
| StudentProfile | userId, graduationYear?, stageId, academicInterests, leaderboardOptIn | `leaderboardOptIn` is off until the student turns it on |
| ParentProfile | userId, preferences | No link to any student |
| ConsentRecord + | userId, document, version, acceptedAt | Append-only |
| CounselorAssignment + | counselorId, studentId, assignedBy | Unique pair |
| DevEmail + | to **PII**, subject, url | Local testing only. Refused in production |

Roles: `STUDENT`, `PARENT`, `COUNSELOR`, `CONTENT_AUTHOR` (writer), `CONTENT_ADMIN` (publisher), `SYSTEM_ADMIN`. A visitor has no account.

**Never collected in the MVP:** date of birth, home address, phone, race or ethnicity, disability, immigration status, or financial information.

## Stages, trails, and games

| Entity | Key fields | Rules |
|---|---|---|
| Stage | name, description, displayOrder | Name unique. New students start in the first. Cannot be deleted while a student or trail uses it |
| Mission (a trail) | slug, status, displayOrder, startAt?, endAt?, publishedVersionId? | Status: draft (never published), published, archived (hidden). Dates are respected but have no editor yet |
| MissionVersion + | missionId, number, status, content, revision, reviewNote?, editedById?, publishedAt? | At most one draft or in-review version per trail. Never edited after publishing |
| MissionCompletion | userId, missionId, periodKey +, sequence +, status, startedAt, completedAt? | Unique on (userId, missionId, periodKey, sequence) |
| QuizAttempt | userId, missionId, versionId, questionIds +, score, startedAt, completedAt? | Tied to the version it began on. One unfinished attempt per person per trail |
| QuizAnswer + | attemptId, questionId, optionId, isCorrect, answeredAt | Unique on (attemptId, questionId). Never updated |
| WeeklyChallenge + | missionId, startAt, endAt, status | Optional for students |

`content` holds the title, description, audience, stages, points for finishing, points per correct answer, minutes, and stops. Each stop has a name, optional reading, optional video with transcript, and one or more questions. `src/lib/trail-content.ts` defines and checks it. The correct answer is never sent to a player before their answer is locked.

`periodKey` is `once` for normal trails, or the day or week for repeatable ones later.

## Rewards and progress

| Entity | Key fields | Rules |
|---|---|---|
| PointTransaction | userId, kind (trail finished, correct answers, adjustment), amount, reason, missionId?, adminActorId?, idempotencyKey, createdAt | **Append-only.** Key unique. An adjustment needs an admin and a reason |
| Badge | name, description, icon, criteria, status | Criteria and icons come from fixed lists. Archived means retired: kept by those who have it, no longer earnable |
| UserBadge | userId, badgeId, earnedAt | Unique pair. Never removed by a criteria change |
| Level | name, minimumPoints, displayOrder | Thresholds unique and increasing |
| UserLevel + | userId, levelId, reachedAt | Unique pair. Keeps levels after threshold changes |

## Content, measurement, and audit

| Entity | Key fields | Rules |
|---|---|---|
| ContentItem + | title, slug, section, body, media, altText, status | Explore pages. Alt text required for images |
| Event | title, description, startAt, location or URL, registrationUrl?, status | |
| CampusPlace + | mapId, hidden, published?, draft?, inReview, revision, reviewNote?, editedById? | Players see only `published`, and only if not hidden. `src/lib/place-content.ts` defines and checks the text |
| Photo + | data, width, height | Re-encoded on arrival at up to 1,200 pixels, which removes location and camera details. Removed a day after no place uses it |
| PlaceVisit + | userId, mapId, placeId, foundAt, solvedAt? | Unique on (userId, mapId, placeId). Records game progress only, never where a player physically is |
| SiteSettings + | flightsEnabled, campusEnabled, contactEmail? | At most one row. Changes audited. The planned InstitutionSettings fields will join it |
| InstitutionSettings + | name, logo, colors, contacts, privacy and terms URLs, timeZone | One row. Changes audited |
| EngagementEvent | userId, eventName, occurredAt, relatedEntityType?, relatedEntityId?, metadata | Names come only from §9. Metadata keys are allow-listed |
| AuditLog | actorUserId, action, entityType, entityId, timestamp, summary | **Append-only.** Summary never holds passwords, tokens, or full records |

A database trigger rejects updates and deletes on `PointTransaction` and `AuditLog`, so the rule does not depend on application code.

## Deletion and retention

There is no delete button for players. An administrator removes someone's information from the People page after confirming the request is genuine. What happens is below, **subject to institutional approval**:

| Data | On removal | Otherwise |
|---|---|---|
| Email, name, profile, password, sessions, consent records, answers | Deleted | To be decided |
| User row | Kept as an empty marker with status `deleted` | n/a |
| Ledger, completions, badges, engagement events | Kept against the marker, with no identity | To be decided |
| Audit log | Kept; summaries contain no contact details | To be decided |
| Backups | Age out on the backup schedule | To be decided |

De-identified activity could still be linkable to a person in small groups, so privacy staff should confirm this is acceptable or require full deletion.

Foreign keys: identity rows cascade from User; ledger, completion, and audit rows restrict deletion of the User row.
