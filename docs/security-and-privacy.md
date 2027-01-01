# Osprey Quest: security and privacy

Nothing here is a claim of legal compliance.

**Built and tested in the proof of concept:** roles and server-side permissions, the authentication settings below, rate limits, append-only ledger and audit log, hidden quiz answers, content security policy, startup checks on settings, a server setup with HTTPS, private passwords and daily backups ([guide](server-guide.md)).

**Planned:** multi-factor sign-in for staff, dependency audit in CI, backups kept off the server.

## Permissions

Checked on the server in every service function. Anything not listed is denied.

| Action | Student | Parent | Counselor | Writer | Publisher | Administrator |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Own profile, progress, history | Yes | Yes | n/a | n/a | n/a | n/a |
| Play student trails | Yes | No | No | No | No | No |
| Play parent trails | No | Yes | No | No | No | No |
| Write and preview trails and campus places; add photos | No | No | No | Yes | Yes | Yes |
| Publish, hide, and order trails; edit stages, badges, and levels; change settings | No | No | No | No | Yes | Yes |
| Aggregate reports | No | No | No | No | Yes | Yes |
| Change roles and a student's stage; reset a name; make a password reset link while email is off; remove someone's information | No | No | No | No | No | Yes |
| See a student's engagement summary (planned) | Own | No | Assigned only | No | No | Yes |
| Adjust points, reason required (planned) | No | No | No | No | No | Yes |

Administrators look people up by exact email, so the page can't be used to browse students. Nobody can change their own role.

New registrations are always Student or Parent. Staff roles are granted only by a system administrator.

## Authentication settings

Better Auth's defaults are not all suitable. Planned changes:

| Setting | Default | Ours | Why |
|---|---|---|---|
| Require email verification | Off | On, unless email is off | Confirms ownership and prevents revealing which emails are registered |
| Revoke sessions on password reset | Off | On | Ends an attacker's session |
| Rate-limit storage | Memory | Database | Survives restarts and works with several servers |
| Client IP source | `X-Forwarded-For` | Only the header named in `TRUSTED_IP_HEADER`, required in production | Otherwise limits can be bypassed |
| Session cookie cache | Optional | Off | Suspension must take effect immediately |

Kept as is: scrypt password hashing, `SameSite=Lax` cookies, and origin validation. Our own actions are Next.js server actions, which check the request origin.

### While email is off

`EMAIL_ADAPTER=off` is for a trial. It lets people in without confirming their email, which has three costs:

- Someone can register an address that isn't theirs. Administrators are told to check before giving an account a staff role.
- Registering an address that is taken says so, which reveals that it has an account.
- Administrators make password reset links and pass them on, so they could sign in as someone else. Each link is logged, works once, lasts an hour, and signs the person out everywhere.

A shared password for the whole site (`osprey.sh site-password on`) can keep strangers out. Turn email on before real students join.

## Other controls

- **Input:** Zod validation on every request. Prisma parameterizes queries; any raw SQL needs review.
- **Photos:** only staff can add them. Files are checked by content, limited to 8 MB, and re-encoded, which strips location data and anything hidden in the file. Players can load a photo only while its place is published.
- **Output:** React escaping. Staff write plain text, never HTML.
- **Headers:** content security policy, HSTS in deployed environments, no framing.
- **Rate limits:** sign-in and registration by IP address; every game action by account.
- **Logs:** internal IDs only. No emails, names, tokens, or request bodies.
- **Secrets:** environment variables, validated at startup. `.env.example` has placeholders only.
- **Seed accounts:** the seed script refuses to run in production. A demonstration server can open the same accounts with a private password chosen during setup. The public one is refused. Close them with `osprey.sh sample-accounts off` before real people join. The first real administrator is created by a one-time command with no default password.
- **Dependencies:** lockfile committed and audited in CI.
- **Tracking:** no third-party analytics, advertising, or externally hosted fonts. **Exception:** YouTube and Vimeo videos. They use each site's reduced-tracking player and load only after the viewer presses play beside a notice, but the video site can still collect data. Privacy staff should approve this, or videos should be hosted by the institution.

## Main threats

| Threat | Response |
|---|---|
| Opening another student's data by changing an ID | Ownership check in the service, with a test per endpoint |
| Student reaching admin | Role check in layout and service |
| Replaying or racing requests for points | Conditional update, unique keys, one transaction |
| Reading quiz answers in browser tools | Correct answers sent only after an answer is locked |
| Offensive or identifying display names | Length and character rules, guidance not to use full names, and an administrator reset. There is no automatic word filter, so someone should check the leaderboard |
| Staff misuse | Least privilege, audited actions, append-only log |
| Being mistaken for an admissions factor | Clear statement at onboarding; no export of game data to admissions |

## Student privacy commitments

- Collect only the fields in `data-dictionary.md`.
- Leaderboards are opt-in and show display name and points only.
- Parents never see student activity. No linking exists in the MVP.
- Game data never affects admission, scholarships, or aid.
- The privacy notice, settings, and an office contact are always reachable.

## Approvals required before real students use it

- [ ] University Relations & Marketing: the name Osprey Quest, the original osprey artwork, and use of brand colors
- [ ] University Relations & Marketing and each building's office: the campus picture, building names, facts, and clues
- [ ] Privacy and legal: FERPA, COPPA, and state student-privacy review
- [ ] Minimum age and consent process. The MVP does not collect date of birth, and **a checkbox alone should not be treated as age verification**
- [ ] Information security review, including staff sign-in requirements
- [ ] Accessibility review, starting from [the checklist](accessibility.md), with an accessibility contact set under Settings
- [ ] Enrollment leadership approval of content and use of insights
- [ ] Retention schedule, and whether an office contact is enough for removal requests
- [ ] A privacy contact address set under Settings, with someone assigned to answer it
- [ ] Hosting, backup, and incident-response owner

Until these are complete, use fictional data only.
