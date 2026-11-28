# My path: a self-check that builds a personal growth path — design

Date: 2026-11-28. Status: awaiting the user's approval.

## Why

Many Muslims don't know where they stand or what to do next, and that
confusion stops them from growing. Bayan should clear it: a short, private
self-check about daily practice, turned into a step-by-step path of lessons
and habits that moves the learner forward a little at a time.

## Goals

- A self-check of about 10–15 quick questions on daily practice: the five
  prayers, the sunnah prayers, witr, tahajjud, daily Quran reading,
  understanding what is recited, dhikr, fasting.
- A personal path built from the answers that mixes **habit steps** (things
  done in daily life) with **lessons** from Bayan's existing tracks.
- A weekly check-in that moves the path forward.

## Non-goals (first version)

- Character and conduct, charity, wuḍūʾ details: later versions.
- Any change to the existing tracks, their placement tests or the "Start
  from zero" plan.
- Syncing self-check answers or check-ins to the account.

## Anti-goals (a failure even if it works)

- Ever naming a level, score or rank from the self-check. The result screen
  says "Here's where we'll start together", never "you are a beginner".
- Guilt: no "you missed", no lost streaks, no red marks for habit steps.
- Overload: never more than two active habit steps at a time.
- Unsourced or one-madhab-only religious guidance presented as the only way.
- XP, points or leaderboards (project rule).

## Decisions made with the user

1. Path B: lessons plus habit steps.
2. No level is ever shown from the self-check.
3. Answers and check-ins stay on the device only.
4. Retake the self-check any time; the app gently offers a retake every 1–2 months.
5. Order follows obligations before extras: someone missing prayers starts
   with the five prayers (with Salah lessons beside them) before sunnah or
   tahajjud.
6. One or two active habit steps at a time.
7. Missing a day carries no guilt; the step stays open.
8. A step is marked done by a **weekly check-in**: "How did ___ go this
   week?" with Mostly / Sometimes / Not yet.
9. Several "Not yet" answers in a row make the app offer a smaller step
   (e.g. just the 2 sunnah of Fajr).
10. The first version has about 20–25 habit steps in four areas:
    - Prayer: all five, on time, correctly → the regular sunnah prayers
      (rawātib) → witr → tahajjud.
    - Quran: a little daily → understanding (Bayan's tracks) → memorising
      short surahs.
    - Dhikr: after each prayer → morning and evening adhkār.
    - Fasting: all of Ramadan → Mondays and Thursdays or the three white days.
11. Each habit step has a short "why" with a Quran or hadith source and a
    note where the madhabs differ, plus an "awaiting scholar review" note
    until reviewed (as with Salah levels 3–4).
12. The existing per-track placement tests keep showing their levels; only
    the self-check never names one.
13. Build approach B (below).

## Approaches considered

- **A. A sixth track.** It reuses the track screens, but tracks are built
  around levels, locks and "% of the Quran" progress, none of which fit
  habits. Track data also syncs to the account, which breaks decision 3.
  Rejected.
- **B. Its own small "My path" feature.** *Chosen.* Data file plus device-only
  store plus a Home card plus a path screen. Lessons link into the
  existing tracks. Most new code, but it keeps answers private and
  leaves the tracks untouched.
- **C. Extend "Start from zero".** That plan is a fixed sequence for
  complete beginners. Making it personal and branching would change
  something that works. Rejected.

## How it works

### Self-check
- One question per screen, tap to answer, with a progress line and a Back
  button. Each question has an honest "I'd rather not say" that is treated
  as the gentlest starting point for that area.
- Answers map deterministically to a starting step in each area. There is
  no scoring and no AI.
- The finish screen shows "Here's where we'll start together" and the first
  one or two habit steps plus the next lesson.

### Path
- One ordered list per area. Each item is either a habit step or a lesson
  link (track + lesson id) that opens the existing lesson.
- Active habit steps are chosen across areas in priority order:
  Prayer obligations → Ramadan (in season) → Quran daily → the rest. At
  most two are active at once.
- A habit step is complete after two weeks answered "Mostly" (*my call*).
  The next step in that area then becomes available.
- Three "Not yet" answers in a row on a step offer its smaller version, if
  it has one (*my call*). The learner may accept or keep the step.
- Check-in answers also include "I was excused this week" (illness,
  travel, menstruation). It counts neither for nor against the step
  (*my call*: prayer and fasting steps must not penalise valid excuses).
- Ramadan steps appear only from about two weeks before Ramadan until its
  end. The date comes from the device's Islamic calendar (Intl,
  islamic-umalqura) (*my call*).

### Home card "This week"
- Shown when the self-check has been taken. It lists the active habit steps
  and the next path lesson. On the first open after 7 days it shows the
  check-in questions inline.
- Before the self-check is taken, it shows a single invitation: "Find your
  next step", which starts the self-check. The learner can dismiss it.
- It sits below Up next and does not replace it.

### Path screen
- It is reached from the Home card. It shows each area's steps, the
  current one highlighted and past ones ticked, plus a Retake button. Later
  steps are visible but quiet, never locked with padlocks.

## Constraints

- Vanilla ES5, files under 300 lines, every new file in `build-files.js`,
  and tests in `test/` run by `node test/run-all.js`.
- All English text in `js/i18n/strings-en.js`; steps live in a data file
  outside `js/data/` (which holds only word data), e.g. `js/path/`.
- Storage: one localStorage key (e.g. `quran_my_path`), device only, so no
  Firestore schema change. Reads and writes are wrapped in try/catch, like
  `daily-ayah.js`.
- Offline: no network needed. The PWA cache picks the new files up through
  the build.
- Habit content is sourced, notes madhab differences, and shows a
  `MY_PATH_SCHOLAR_REVIEWED = false` note until reviewed.
- Accessible, mobile-first, the existing design language, no new
  animations.

## Left to the builder

- Exact question wording and the answer-to-start-step table, written from
  decision 10 and shown to the user before release.
- File split: data and rules, the store, the self-check UI, the Home card
  and the path screen.
- Exact copy for check-in prompts and the smaller-step offer, in the app's
  tone: plain, warm, no exclamation marks.
