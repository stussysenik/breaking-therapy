# lesson-testing

## ADDED Requirements

### Requirement: Teacher→student lesson tests drive every task
Every implementation task SHALL be driven by a pre-written lesson test file under `tests/lessons/` named `NN-<topic>.lesson.test.ts`. The teacher (spec) authors the lesson; the student (implementing agent) writes the minimum code to pass it. Each lesson file MUST open with a doc comment stating: the concept being taught, why it matters to breaking-therapy, and the definition of done.

#### Scenario: Lesson file anatomy is enforced
- **WHEN** the meta lesson (lesson 00) scans `tests/lessons/*.lesson.test.ts`
- **THEN** every file matches the `NN-<topic>` naming pattern and begins with a doc comment containing `@concept`, `@why`, and `@done` tags

### Requirement: Red before green, proven in the terminal
A task SHALL be started by running its lesson and observing failure (exit ≠ 0), and SHALL only be marked complete after the same command passes (exit 0) alongside the full gate. Success claims without terminal proof are invalid.

#### Scenario: Task completion gate
- **WHEN** the student finishes a task
- **THEN** `npx vitest run tests/lessons/<NN>-*.lesson.test.ts` exits 0 and `npm run typecheck && npm run lint && npx vitest run` exits 0

#### Scenario: Skipped lessons are forbidden
- **WHEN** the meta lesson scans for `.skip`, `.todo`, or commented-out assertions in `tests/lessons/`
- **THEN** zero matches are found

### Requirement: Lessons are unit-based and hermetic
Lesson tests SHALL be Vitest unit tests exercising pure modules and component contracts — no network, no live commerce-backend calls, no GPU. External boundaries are represented by committed fixtures under `tests/fixtures/`.

#### Scenario: Hermetic run
- **WHEN** the full lesson suite runs with network access disabled
- **THEN** all lessons produce the same result as with network access
