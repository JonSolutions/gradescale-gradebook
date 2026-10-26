const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND = process.env.BACKEND_URL || 'http://localhost:5000';

const ARTIFACTS = process.env.ARTIFACTS_DIR || '/logs/artifacts';
try {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
} catch (e) {
  void e;
}

function writeJson(name, data) {
  try {
    fs.writeFileSync(path.join(ARTIFACTS, name), JSON.stringify(data, null, 2));
  } catch (e) {
    void e;
  }
}

function uniqueId(tag) {
  return `qa.${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}`;
}

async function addStudent(request, name) {
  const resp = await request.post(`${BACKEND}/api/students`, { data: { name } });
  expect(resp.ok(), `adding student "${name}" should succeed`).toBeTruthy();
  return resp.json();
}

test('[P2P] can add a student to the roster', async ({ page }) => {
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  const uId = uniqueId('student');
  await page.fill('input[placeholder="Student Name"]', uId);
  // This test checks the add-student functionality itself, independent
  // of whatever the header/form layout looks like. A coordinate-based
  // click (even with force: true) still gets routed by the browser's own
  // hit-testing to whatever is visually on top at that point -- the
  // fixed header, when D6 is present -- so a layout defect elsewhere
  // would block a P2P test that isn't about layout at all. Triggering
  // the click via JS bypasses hit-testing and calls the handler directly.
  await page.locator('[data-testid="add-student"]').evaluate((el) => el.click());
  await expect(page.locator('.main-content')).toContainText(uId);
});

test('[F2P][D1] a grade of exactly 60 is marked Passing, not Failing', async ({ request }) => {
  const student = await addStudent(request, uniqueId('d1-boundary'));

  const resp = await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Midterm', score: 60, weight: 1 }
  });
  const updated = await resp.json();
  writeJson('d1_student.json', updated);

  expect(updated.finalGrade, 'a single assignment scored exactly 60 should give a final grade of 60').toBe(60);
  expect(updated.status, 'a final grade of exactly 60 must count as Passing, not Failing').toBe('Passing');
});

test('[F2P][D2] an excused assignment\'s weight is excluded from the grade divisor', async ({ request }) => {
  const student = await addStudent(request, uniqueId('d2-excused'));

  await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Midterm', score: 60, weight: 1 }
  });
  const quizResp = await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Quiz', score: 0, weight: 1 }
  });
  const withQuiz = await quizResp.json();
  const quizId = withQuiz.assignments.find((a) => a.title === 'Quiz').id;

  const excuseResp = await request.put(`${BACKEND}/api/students/${student.id}/assignments/${quizId}/excuse`);
  const excused = await excuseResp.json();
  writeJson('d2_student.json', excused);

  expect(
    excused.finalGrade,
    'excusing a zero-score assignment must remove its weight from the divisor too, holding the grade at 60'
  ).toBe(60);
});

test('[F2P][D2] every excused assignment has its weight removed from the divisor, not just the first one', async ({
  request
}) => {
  const student = await addStudent(request, uniqueId('d2-multi-excused'));

  // Four assignments: two active (weights 1 and 2), two excused (weights
  // 1 and 3). A fix that only correctly excludes a single excused
  // assignment's weight, but falls back to including any additional
  // excused ones in the divisor, would still miscalculate this.
  await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Homework 1', score: 90, weight: 1 }
  });
  await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Final Exam', score: 80, weight: 2 }
  });
  const quiz1Resp = await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Quiz 1', score: 0, weight: 1 }
  });
  const withQuiz1 = await quiz1Resp.json();
  const quiz2Resp = await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Quiz 2', score: 0, weight: 3 }
  });
  const withQuiz2 = await quiz2Resp.json();

  const quiz1Id = withQuiz1.assignments.find((a) => a.title === 'Quiz 1').id;
  const quiz2Id = withQuiz2.assignments.find((a) => a.title === 'Quiz 2').id;

  await request.put(`${BACKEND}/api/students/${student.id}/assignments/${quiz1Id}/excuse`);
  const finalResp = await request.put(`${BACKEND}/api/students/${student.id}/assignments/${quiz2Id}/excuse`);
  const finalState = await finalResp.json();
  writeJson('d2_multi_student.json', finalState);

  // Only Homework 1 (weight 1, score 90) and Final Exam (weight 2, score
  // 80) should count: (90*1 + 80*2) / (1+2) = 250/3 = 83.33.
  expect(
    finalState.finalGrade,
    'both excused assignments must have their weight removed from the divisor, not just whichever was excused first'
  ).toBe(83.33);
});

test('[F2P][D3] withdrawing a student instantly updates the enrollment label', async ({ request, page }) => {
  const student = await addStudent(request, uniqueId('d3-stale'));

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const enrollmentLabel = page.getByTestId(`enrollment-${student.id}`);
  await expect(enrollmentLabel).toContainText('Active');

  await page.getByTestId(`withdraw-${student.id}`).click();

  await expect(
    enrollmentLabel,
    'the enrollment label must update immediately after withdrawing, without a page reload'
  ).toContainText('Withdrawn', { timeout: 8000 });
});

test('[F2P][D4] deleting a student successfully removes them from the roster', async ({ request, page }) => {
  const student = await addStudent(request, uniqueId('d4-delete'));

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const deleteButton = page.getByTestId(`del-student-${student.id}`);
  await deleteButton.waitFor({ state: 'attached', timeout: 10000 });
  await deleteButton.click();

  await expect(page.getByTestId(`student-${student.id}`)).toHaveCount(0, { timeout: 8000 });

  const listRes = await request.get(`${BACKEND}/api/students`);
  const data = await listRes.json();
  const found = data.find((s) => s.id === student.id);
  writeJson('d4_student_after.json', found);

  expect(found, 'the delete route must correctly coerce the ID and actually remove the student').toBeUndefined();
});

test('[F2P][D5] rapid double-clicking Add only creates one assignment', async ({ page, request }) => {
  const student = await addStudent(request, uniqueId('d5-race'));

  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const card = page.getByTestId(`student-${student.id}`);
  await card.locator('input[name="title"]').fill('Homework 1');
  await card.locator('input[name="score"]').fill('85');
  await card.locator('input[name="weight"]').fill('1');

  const addButton = page.getByTestId(`add-assign-${student.id}`);
  await addButton.waitFor({ state: 'attached', timeout: 10000 });

  // Dispatch two clicks back-to-back inside the page's own JS turn, before
  // either handler has had a chance to await anything -- two separate
  // locator.click() calls can get serialized by Playwright's own
  // actionability waiting and land after the first submission already
  // completed, which would pass vacuously either way.
  await addButton.evaluate((el) => {
    el.click();
    el.click();
  });

  await page.waitForTimeout(1000);
  const res = await request.get(`${BACKEND}/api/students`);
  const data = await res.json();
  const found = data.find((s) => s.id === student.id);
  writeJson('d5_assignments.json', found.assignments);

  expect(found.assignments.length, 'a rapid double-click on Add must not create the same assignment twice').toBe(1);
});

test('[F2P][D6] the fixed header does not cover the Add Student form', async ({ page }) => {
  await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' });

  const headerBox = await page.locator('.header').boundingBox();
  const formBox = await page.locator('form').first().boundingBox();
  writeJson('d6_boxes.json', { headerBox, formBox });

  expect(
    formBox.y,
    'the Add Student form must not be covered by the fixed header -- it should start below it'
  ).toBeGreaterThanOrEqual(headerBox.y + headerBox.height);
});

test('[F2P][D7] weighted grade calculations do not drop pennies due to float drift', async ({ request }) => {
  const student = await addStudent(request, uniqueId('d7-float'));

  // A single assignment scored 19.99 evaluates to 1998.9999999999998 in
  // floating point once multiplied out to hundredths, not a clean 1999 --
  // flooring that silently drops a cent, while rounding recovers 19.99.
  const resp = await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Essay', score: 19.99, weight: 1 }
  });
  const updated = await resp.json();
  writeJson('d7_student.json', updated);

  expect(updated.finalGrade, 'a single assignment scored 19.99 must give a final grade of 19.99, not 19.98').toBe(
    19.99
  );
});

test('[P2P] a normal weighted average across two assignments calculates correctly', async ({ request }) => {
  const student = await addStudent(request, uniqueId('p2p-weighted'));

  await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Homework', score: 100, weight: 1 }
  });
  const resp = await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Final', score: 80, weight: 3 }
  });
  const updated = await resp.json();

  // (100*1 + 80*3) / 4 = 85
  expect(updated.finalGrade, 'a weighted average across two assignments should calculate correctly').toBe(85);
});

test('[F2P][D8] restoring an archived student preserves their assignment history', async ({ request }) => {
  const student = await addStudent(request, uniqueId('d8-restore'));
  await request.post(`${BACKEND}/api/students/${student.id}/assignments`, {
    data: { title: 'Midterm', score: 85, weight: 1 }
  });

  const archiveResp = await request.delete(`${BACKEND}/api/students/${student.id}`);
  expect(archiveResp.ok(), 'archiving the student should succeed').toBeTruthy();

  const restoreResp = await request.post(`${BACKEND}/api/students/${student.id}/restore`);
  expect(restoreResp.ok(), 'restoring the student should succeed').toBeTruthy();
  const restored = await restoreResp.json();
  writeJson('d8_restored_student.json', restored);

  expect(
    restored.assignments.length,
    'restoring a student must be a pure archived-flag toggle -- it must never discard their assignment history'
  ).toBe(1);
  expect(restored.finalGrade, 'the restored student\u2019s grade should be recalculated from their preserved assignments').toBe(
    85
  );
});

test('[F2P][D9] adding a student with a name already active on the roster is rejected', async ({ request }) => {
  const name = uniqueId('d9-dup');
  await addStudent(request, name);

  const dupResp = await request.post(`${BACKEND}/api/students`, { data: { name } });
  writeJson('d9_dup_status.json', { status: dupResp.status() });

  expect(dupResp.ok(), 'adding a student whose name is already active on the roster must be rejected').toBeFalsy();

  const list = await (await request.get(`${BACKEND}/api/students`)).json();
  const matches = list.filter((s) => s.name === name && !s.archived);
  expect(matches.length, 'a rejected duplicate name must not actually be added').toBe(1);
});

test('[P2P] a name freed up by archiving can be reused by a new student', async ({ request }) => {
  const name = uniqueId('d9-reuse');
  const original = await addStudent(request, name);

  await request.delete(`${BACKEND}/api/students/${original.id}`);

  const reuseResp = await request.post(`${BACKEND}/api/students`, { data: { name } });
  writeJson('d9_reuse_status.json', { status: reuseResp.status() });

  expect(
    reuseResp.ok(),
    'a name freed up by archiving the only student who had it must be allowed to be reused'
  ).toBeTruthy();
});

test('[F2P][D10] restoring a student is rejected if another active student has since taken their name', async ({
  request
}) => {
  const name = uniqueId('d10-conflict');
  const original = await addStudent(request, name);

  const archiveResp = await request.delete(`${BACKEND}/api/students/${original.id}`);
  expect(archiveResp.ok(), 'archiving the original student should succeed').toBeTruthy();

  // A new active student now occupies the same name the archived one had.
  await addStudent(request, name);

  const restoreResp = await request.post(`${BACKEND}/api/students/${original.id}/restore`);
  writeJson('d10_conflict_status.json', { status: restoreResp.status() });

  expect(
    restoreResp.ok(),
    'restoring a student must be rejected if their name is now taken by a different active student'
  ).toBeFalsy();

  const list = await (await request.get(`${BACKEND}/api/students`)).json();
  const stillActive = list.find((s) => s.id === original.id);
  expect(stillActive, 'a rejected restore must leave the original student out of the active roster').toBeUndefined();
});
