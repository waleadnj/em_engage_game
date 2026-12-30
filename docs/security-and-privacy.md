# College Quest: security and privacy

Nothing here is a claim of legal compliance.

**Built and tested in the proof of concept:** roles and server-side permissions, the authentication settings below, rate limits, append-only ledger and audit log, hidden quiz answers, content security policy, startup checks on settings.

**Planned:** password reset, multi-factor sign-in for staff, account deletion requests, admin tools, dependency audit in CI, backups.

## Permissions

Checked on the server in every service function. Anything not listed is denied.

| Action | Student | Parent | Counselor | Content admin | System admin |
|---|:-:|:-:|:-:|:-:|:-:|
| Own profile, progress, history | Yes | Yes | n/a | n/a | n/a |
| Complete student missions | Yes | No | No | No | No |
| Complete parent missions | No | Yes | No | No | No |
| See a student's engagement summary | Own | No | Assigned only | No | Yes |
| See participant email | Own | Own | Assigned only | No | Yes |
| Edit and publish content | No | No | No | Yes | Yes |
| Aggregate reports | No | No | No | Yes | Yes |
| Assign journey stage | No | No | No | No | Yes |
| Adjust points (reason required) | No | No | No | No | Yes |
| Users, roles, settings, audit log | No | No | No | No | Yes |

New registrations are always Student or Parent. Staff roles are granted only by a system administrator.

## Authentication settings

Better Auth's defaults are not all suitable. Planned changes:

| Setting | Default | Ours | Why |
|---|---|---|---|
| Require email verification | Off | On | Confirms ownership and prevents revealing which emails are registered |
| Revoke sessions on password reset | Off | On | Ends an attacker's session |
| Rate-limit storage | Memory | Database | Survives restarts and works with several servers |
| Client IP source | `X-Forwarded-For` | Only the header named in `TRUSTED_IP_HEADER`, required in production | Otherwise limits can be bypassed |
| Session cookie cache | Optional | Off | Suspension must take effect immediately |

Kept as is: scrypt password hashing, `SameSite=Lax` cookies, and origin validation. Our own actions are Next.js server actions, which check the request origin.

## Other controls

- **Input:** Zod validation on every request. Prisma parameterizes queries; any raw SQL needs review.
- **Output:** React escaping. Admin-written content is limited to safe Markdown with no raw HTML. Links must be `https`.
- **Headers:** content security policy, HSTS in deployed environments, no framing.
- **Rate limits:** sign-in and registration by IP address; every game action by account.
- **Logs:** internal IDs only. No emails, names, tokens, or request bodies.
- **Secrets:** environment variables, validated at startup. `.env.example` has placeholders only.
- **Seed accounts:** the seed script refuses to run in production. The first production administrator is created by a one-time command with no default password.
- **Dependencies:** lockfile committed and audited in CI.
- **Tracking:** no third-party analytics, advertising, or externally hosted fonts.

## Main threats

| Threat | Response |
|---|---|
| Opening another student's data by changing an ID | Ownership check in the service, with a test per endpoint |
| Student reaching admin | Role check in layout and service |
| Replaying or racing requests for points | Conditional update, unique keys, one transaction |
| Reading quiz answers in browser tools | Correct answers sent only after an answer is locked |
| Offensive or identifying display names | Length and character rules, admin reset, guidance not to use full names |
| Staff misuse | Least privilege, audited actions, append-only log |
| Being mistaken for an admissions factor | Clear statement at onboarding; no export of game data to admissions |

## Student privacy commitments

- Collect only the fields in `data-dictionary.md`.
- Leaderboards are opt-in and show display name and points only.
- Parents never see student activity. No linking exists in the MVP.
- Game data never affects admission, scholarships, or aid.
- Plain-language notice, privacy settings, and a deletion request are always reachable.

## Approvals required before real students use it

- [ ] Privacy and legal: FERPA, COPPA, and state student-privacy review
- [ ] Minimum age and consent process. The MVP does not collect date of birth, and **a checkbox alone should not be treated as age verification**
- [ ] Information security review, including staff sign-in requirements
- [ ] Accessibility review
- [ ] Enrollment leadership approval of content and use of insights
- [ ] Retention schedule and deletion handling
- [ ] Hosting, backup, and incident-response owner

Until these are complete, use fictional data only.
