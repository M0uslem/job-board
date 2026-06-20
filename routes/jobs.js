const express = require('express');
const pool = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();

function recruiterOnly(req, res, next) {
  if (req.user.role !== 'recruiter') {
    return res.status(403).json({ error: 'Recruiter access required' });
  }
  next();
}

router.get('/recruiter/summary', auth, recruiterOnly, async (req, res) => {
  try {
    const [jobRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM jobs WHERE recruiter_id = ?',
      [req.user.id]
    );
    const [appRows] = await pool.execute(
      `SELECT COUNT(a.id) AS total FROM applications a
       JOIN jobs j ON a.job_id = j.id WHERE j.recruiter_id = ?`,
      [req.user.id]
    );
    res.json({
      totalJobs: Number(jobRows[0].total),
      totalApplications: Number(appRows[0].total),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

router.get('/', async (req, res) => {
  try {
    const [jobs] = await pool.execute('SELECT * FROM jobs ORDER BY created_at DESC');
    res.json(jobs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [jobs] = await pool.execute('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    if (!jobs.length) {
      return res.status(404).json({ error: 'Job not found' });
    }
    res.json(jobs[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch job' });
  }
});

router.post('/', auth, recruiterOnly, async (req, res) => {
  const { title, description, company, location, salary, skills, requirements } = req.body;

  if (!title || !description) {
    return res.status(400).json({ error: 'title and description are required' });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO jobs (recruiter_id, title, description, company, location, salary, skills, requirements)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title,
        description,
        company || null,
        location || null,
        salary || null,
        skills || null,
        requirements || null,
      ]
    );
    res.status(201).json({ id: result.insertId, recruiter_id: req.user.id, ...req.body });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create job' });
  }
});

router.put('/:id', auth, recruiterOnly, async (req, res) => {
  const { title, description, company, location, salary, skills, requirements } = req.body;

  try {
    const [jobs] = await pool.execute('SELECT recruiter_id FROM jobs WHERE id = ?', [
      req.params.id,
    ]);
    if (!jobs.length) {
      return res.status(404).json({ error: 'Job not found' });
    }
    if (jobs[0].recruiter_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own jobs' });
    }

    await pool.execute(
      `UPDATE jobs SET title = ?, description = ?, company = ?, location = ?,
       salary = ?, skills = ?, requirements = ? WHERE id = ?`,
      [
        title,
        description,
        company || null,
        location || null,
        salary || null,
        skills || null,
        requirements || null,
        req.params.id,
      ]
    );
    const [updated] = await pool.execute('SELECT * FROM jobs WHERE id = ?', [req.params.id]);
    res.json(updated[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update job' });
  }
});

router.delete('/:id', auth, recruiterOnly, async (req, res) => {
  try {
    const [jobs] = await pool.execute('SELECT recruiter_id FROM jobs WHERE id = ?', [
      req.params.id,
    ]);
    if (!jobs.length) {
      return res.status(404).json({ error: 'Job not found' });
    }
    if (jobs[0].recruiter_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own jobs' });
    }

    await pool.execute('DELETE FROM jobs WHERE id = ?', [req.params.id]);
    res.json({ message: 'Job deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete job' });
  }
});

module.exports = router;
