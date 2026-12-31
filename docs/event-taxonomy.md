# Osprey Quest: event taxonomy

Events are stored in the app's own database. Each holds an internal user ID, a time, and at most one related item. No answers, contact details, or third-party trackers.

`src/server/events.ts` lists every event the code can record.

| Event | Recorded when | Related item |
|---|---|---|
| account_registered | A student account is created | None |
| parent_account_registered | A parent account is created | None |
| onboarding_completed | Onboarding is saved for the first time | None |
| mission_started | A mission is started for the first time | Mission |
| quiz_started | A quiz attempt is created, including replays | Mission |
| quiz_completed | An attempt is scored, including replays | Mission |
| mission_completed | A mission is completed for the first time | Mission |
| badge_earned | A badge is awarded | Badge |
| level_reached | A level above the first is reached | Level |
| place_found | A place on a campus map is found for the first time. Finding it again after starting the map over isn't recorded | Place |
| place_clue_solved | A place is found again from its clue for the first time | Place |
| leaderboard_opt_in_changed | A student joins or leaves the leaderboard in Settings | None |

Planned from §9 of the spec: mission_viewed, event_link_clicked, campus_visit_mission_completed, communication_preference_changed.

**Active participant** means a student or parent with at least one event in the period.
