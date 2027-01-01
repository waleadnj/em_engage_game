# Accessibility

**Goal:** WCAG 2.1, Level AA, the standard named in the ADA Title II web rule. This is a record of what was checked. It isn't a claim that the site complies, and only the institution can decide that.

## What was checked, January 2027

Every page was checked as a student, a parent and staff, with an automated checker (axe) and by measuring what a checker can't judge:

| Check | Result |
|---|---|
| Automated checks on 38 pages and screens | No failures |
| Keyboard only: every control shown clearly, no traps | Passed |
| 400% zoom (320 pixels wide): nothing cut off or scrolling sideways, apart from the report table on the staff overview, which scrolls in its own box | Passed after fixes |
| Wider text spacing: nothing cut off | Passed |
| Text over pictures: measured against the pictures behind it | Passed after fixes |
| Outlines of fields, answers and keyboard focus: at least 3 to 1 | Passed after fixes |
| Moving pictures: can be paused, and stay still when a device asks for less motion | Passed after fixes |

The automated checks, and tests for each fix, run with the browser tests (`tests/e2e/accessibility.spec.ts`).

## What people still need to check

No automated check replaces these. Ask the accessibility office to include people who use these tools every day.

- [ ] **Screen readers:** NVDA or JAWS on Windows, VoiceOver on a Mac and an iPhone, TalkBack on Android. Sign up, play a trail, explore the campus map with its buttons, and solve a clue from the list. Is each change announced, once, and in a sensible order?
- [ ] **Voice control:** Dragon or the one built into a phone. Can every button be chosen by the words on it?
- [ ] **Magnification** at 200% and 400%, and Windows high contrast mode on a real computer.
- [ ] **Switch or keyboard only,** from sign-up to the results page.
- [ ] **Plain language,** and whether the instructions make sense to someone new.
- [ ] **Staff pages:** could a colleague with a disability write and publish a trail?
- [ ] **The wording of the accessibility page,** which is only a draft, and who answers its contact address.

## Known limits

- **Flights between stops are a visual game.** They need sight and quick reactions. They're optional, never affect points, and can be skipped or turned off.
- **Flying over the campus map is visual too.** Buttons and lists do the same job.
- **Videos play on YouTube or Vimeo,** whose players the institution doesn't control.

## Rules for content

- **Videos** need accurate captions, a transcript, and a spoken version of anything important on screen. The editor won't send or publish a trail until the writer confirms it. Trails published before January 2027 weren't asked, so check any that have a video.
- **Photos** need a description, which the editor requires. Don't use photos of text.
- **Writing:** don't rely on color or position alone, such as "the blue building on the left".
