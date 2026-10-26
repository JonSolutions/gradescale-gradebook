const express = require('express');
const cors = require('cors');
const store = require('./store');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/students', (req, res) => {
  res.json(store.listActiveStudents());
});

app.get('/api/students/archived', (req, res) => {
  res.json(store.listArchivedStudents());
});

app.post('/api/students', (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }
  res.status(201).json(store.enrichStudent(store.createStudent(name)));
});

app.delete('/api/students/:id', (req, res) => {
  const id = req.params.id;
  const student = store.findStudent(id);
  if (!student) {
    return res.status(404).json({ error: `no student with id ${id}` });
  }
  store.archiveStudent(student);
  res.status(200).json({ archived: true, id });
});

app.post('/api/students/:id/restore', (req, res) => {
  const id = Number(req.params.id);
  const student = store.findStudent(id);
  if (!student) {
    return res.status(404).json({ error: `no student with id ${id}` });
  }
  res.status(200).json(store.enrichStudent(store.restoreStudent(student)));
});

app.put('/api/students/:id/enrollment', (req, res) => {
  const id = Number(req.params.id);
  const student = store.findStudent(id);
  if (!student) {
    return res.status(404).json({ error: `no student with id ${id}` });
  }
  const enrollment = typeof req.body.enrollment === 'string' ? req.body.enrollment.trim() : '';
  if (!enrollment) {
    return res.status(400).json({ error: 'enrollment status is required' });
  }
  res.status(200).json(store.enrichStudent(store.updateEnrollment(student, enrollment)));
});

app.post('/api/students/:id/assignments', (req, res) => {
  const id = Number(req.params.id);
  const student = store.findStudent(id);
  if (!student) {
    return res.status(404).json({ error: `no student with id ${id}` });
  }
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const score = Number(req.body.score);
  const weight = Number(req.body.weight);
  if (!title || !Number.isFinite(score) || !Number.isFinite(weight) || weight <= 0) {
    return res.status(400).json({ error: 'title, a numeric score, and a positive weight are required' });
  }
  store.addAssignment(student, { title, score, weight });
  res.status(201).json(store.enrichStudent(student));
});

app.put('/api/students/:sId/assignments/:aId/excuse', (req, res) => {
  const sId = Number(req.params.sId);
  const aId = Number(req.params.aId);
  const student = store.findStudent(sId);
  if (!student) {
    return res.status(404).json({ error: `no student with id ${sId}` });
  }
  const assignment = store.excuseAssignment(student, aId);
  if (!assignment) {
    return res.status(404).json({ error: `no assignment with id ${aId}` });
  }
  res.status(200).json(store.enrichStudent(student));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`GradeScale backend listening on port ${PORT}`);
});

module.exports = app;
