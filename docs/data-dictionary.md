# College Quest: data dictionary

`prisma/schema.prisma` is the authority for what exists today. This page also describes entities planned for later phases.

**Not built yet:** ParentProfile, CounselorAssignment, DeletionRequest, WeeklyChallenge, ContentItem, Event, InstitutionSettings, and the prerequisite, transcript, call-to-action, repeat-policy, and time-limit fields.

Conventions: IDs are random and carry no meaning. Times are stored in UTC and shown in the institution's time zone. **PII** marks data that identifies a person. Entities marked **+** are additions to §13 of the spec.

## Identity

| Entity | Key fields | Rules |
|---|---|---|
| User | id, name (the display name) **PII**, email **PII**, emailVerified, role, onboardedAt, status (active, suspended, deleted), timestamps | Email unique. One role per user |
| Account + | userId, provider, password hash | Managed by Better Auth. Hash never leaves the server |
| Session + | userId, token, expiresAt, IP address **PII**, user agent | Managed by Better Auth. Deleted on suspension |
| Verification + | identifier **PII**, token, expiresAt | Email verification and password reset |
| RateLimit + | key, count, window | Stored in the database, not memory |
| StudentProfile | userId, graduationYear?, journeyStage, academicInterests | `leaderboardOptIn` (default false) and `communicationPreferences` arrive with those features |
| ParentProfile | userId, preferences | No link to any student |
| ConsentRecord + | userId, document, version, acceptedAt | Append-only |
| CounselorAssignment + | counselorId, studentId, assignedBy | Unique pair |
| DevEmail + | to **PII**, subject, url | Local testing only. Refused in production |
| DeletionRequest + | userId, status, requestedAt, completedAt | Handled by a system administrator |

Roles: `STUDENT`, `PARENT`, `COUNSELOR`, `CONTENT_ADMIN`, `SYSTEM_ADMIN`. A visitor has no account.

**Never collected in the MVP:** date of birth, home address, phone, race or ethnicity, disability, immigration status, or financial information.

## Missions and trivia

| Entity | Key fields | Rules |
|---|---|---|
| Mission | title, slug, description, content, category, eligibleStages, audience +, missionType, pointValue, estimatedMinutes, startAt?, endAt?, status, completionRule, repeatPolicy, prerequisiteMissionId? +, mediaTranscript? +, callToAction? +, createdBy | Slug unique. Status: draft, published, archived. Prerequisites cannot form a loop |
| MissionCompletion | userId, missionId, periodKey +, sequence +, status, startedAt, completedAt?, completionMetadata | Unique on (userId, missionId, periodKey, sequence) |
| Quiz + | missionId, categories, questionCount | Questions are drawn at random from the categories. No time limit |
| QuizQuestion | category, difficulty, questionText, explanation, status | Retired, not deleted, once used |
| QuizOption | questionId, optionText, isCorrect | Exactly one correct. `isCorrect` is never sent before an answer is locked |
| QuizAttempt | userId, quizId, questionIds +, score, startedAt, completedAt? | The question set is fixed when the attempt starts |
| QuizAnswer + | attemptId, questionId, optionId, isCorrect, answeredAt | Unique on (attemptId, questionId). Never updated |
| WeeklyChallenge + | missionId, startAt, endAt, status | Optional for students |

`periodKey` is `once` for normal missions, or the day or week for repeatable ones. `sequence` counts attempts in that period up to the configured cap.

## Rewards and progress

| Entity | Key fields | Rules |
|---|---|---|
| PointTransaction | userId, amount, reason, missionId?, adminActorId?, idempotencyKey, createdAt | **Append-only.** Key unique. An adjustment needs an admin and a reason |
| Badge | name, description, icon, criteria, status | Criteria come from a fixed set of rule types |
| UserBadge | userId, badgeId, earnedAt | Unique pair. Never removed by a criteria change |
| Level | name, minimumPoints, displayOrder | Thresholds unique and increasing |
| UserLevel + | userId, levelId, reachedAt | Unique pair. Keeps levels after threshold changes |

## Content, measurement, and audit

| Entity | Key fields | Rules |
|---|---|---|
| ContentItem + | title, slug, section, body, media, altText, status | Explore pages. Alt text required for images |
| Event | title, description, startAt, location or URL, registrationUrl?, status | |
| InstitutionSettings + | name, logo, colors, contacts, privacy and terms URLs, timeZone | One row. Changes audited |
| EngagementEvent | userId, eventName, occurredAt, relatedEntityType?, relatedEntityId?, metadata | Names come only from §9. Metadata keys are allow-listed |
| AuditLog | actorUserId, action, entityType, entityId, timestamp, summary | **Append-only.** Summary never holds passwords, tokens, or full records |

A database trigger rejects updates and deletes on `PointTransaction` and `AuditLog`, so the rule does not depend on application code.

## Deletion and retention

Proposed, **subject to institutional approval**:

| Data | On account deletion | Otherwise |
|---|---|---|
| Email, profile, password, sessions, answers | Deleted | To be decided |
| User row | Kept as an empty marker with status `deleted` | n/a |
| Ledger, completions, badges, engagement events | Kept against the marker, with no identity | To be decided |
| Audit log | Kept; summaries contain no contact details | To be decided |
| Backups | Age out on the backup schedule | To be decided |

De-identified activity could still be linkable to a person in small groups, so privacy staff should confirm this is acceptable or require full deletion.

Foreign keys: identity rows cascade from User; ledger, completion, and audit rows restrict deletion of the User row.
