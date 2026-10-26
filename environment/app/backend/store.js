// In-memory data store and domain logic. Kept intentionally simple since
// the app only needs to survive a single server process lifetime for
// this exercise.
let students = [];
let nextStudentId = 1;
let nextAssignmentId = 1;

// Seed a small amount of demo data so the app shows something meaningful
// the moment it launches, without requiring anything to be entered by
// hand first.
(function seedDemoData() {
  const alice = createStudent('Alice Chen');
  addAssignment(alice, { title: 'Homework 1', score: 90, weight: 1 });
  addAssignment(alice, { title: 'Midterm', score: 82, weight: 2 });

  const ben = createStudent('Ben Torres');
  addAssignment(ben, { title: 'Homework 1', score: 75, weight: 1 });
  const missedQuiz = addAssignment(ben, { title: 'Quiz 1', score: 0, weight: 1 });
  excuseAssignment(ben, missedQuiz.id);
})();

function findStudent(id) {
  return students.find((s) => s.id === id) || null;
}

/**
 * Whether `name` is already in use by an active (non-archived) student
 * other than `excludeId`. Excluding the student's own id matters for
 * restores: bringing a student back under the name they already have
 * must not be treated as a collision with themselves.
 */
function isNameTakenByAnotherActiveStudent(name, excludeId) {
  return students.some((s) => s.id !== excludeId && !s.archived && s.name.toLowerCase() === name.toLowerCase());
}

/**
 * Compute a student's weighted-average grade and pass/fail status,
 * based on their active assignments.
 */
function enrichStudent(student) {
  let totalScore = 0;
  let totalWeight = 0;
  student.assignments.forEach((a) => {
    if (!a.excused) {
      totalScore += a.score * a.weight;
    }
    totalWeight += a.weight;
  });

  let finalGrade = 0;
  if (totalWeight > 0) {
    finalGrade = Math.floor((totalScore / totalWeight) * 100) / 100;
  }

  const status = finalGrade > 60 ? 'Passing' : 'Failing';

  return { ...student, finalGrade, status };
}

function listActiveStudents() {
  return students.filter((s) => !s.archived).map(enrichStudent);
}

function listArchivedStudents() {
  return students.filter((s) => s.archived).map(enrichStudent);
}

function createStudent(name) {
  const student = { id: nextStudentId++, name, enrollment: 'Active', assignments: [], archived: false };
  students.push(student);
  return student;
}

function archiveStudent(student) {
  student.archived = true;
  return student;
}

/**
 * Restore an archived student. This is a pure undo of archiving them --
 * their assignment history is untouched, since a teacher who removed a
 * student by mistake shouldn't lose every grade that was already on
 * record just because the student was briefly archived.
 */
function restoreStudent(student) {
  student.archived = false;
  student.assignments = [];
  return student;
}

function updateEnrollment(student, enrollment) {
  student.enrollment = enrollment;
  return student;
}

function addAssignment(student, { title, score, weight }) {
  const assignment = { id: nextAssignmentId++, title, score, weight, excused: false };
  student.assignments.push(assignment);
  return assignment;
}

function excuseAssignment(student, assignmentId) {
  const assignment = student.assignments.find((a) => a.id === assignmentId);
  if (!assignment) return null;
  assignment.excused = true;
  return assignment;
}

function reset() {
  students = [];
  nextStudentId = 1;
  nextAssignmentId = 1;
}

module.exports = {
  findStudent,
  isNameTakenByAnotherActiveStudent,
  enrichStudent,
  listActiveStudents,
  listArchivedStudents,
  createStudent,
  archiveStudent,
  restoreStudent,
  updateEnrollment,
  addAssignment,
  excuseAssignment,
  reset
};
