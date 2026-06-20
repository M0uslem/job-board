const express = require('express');
const pool = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();

function candidateOnly(req, res, next) {
  if (req.user.role !== 'candidate') {
    return res.status(403).json({ error: 'Candidate access required' });
  }
  next();
}

function recruiterOnly(req, res, next) {
  if (req.user.role !== 'recruiter') {
    return res.status(403).json({ error: 'Recruiter access required' });
  }
  next();
}

router.get('/my', auth, candidateOnly, async (req, res) => {
  try {
    const [applications] = await pool.execute(
      `SELECT a.id, a.job_id, a.status, a.created_at, j.title, j.company, j.location, j.salary
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       WHERE a.candidate_id = ?
       ORDER BY a.created_at DESC`,
      [req.user.id]
    );
    res.json(applications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

router.get('/job/:jobId', auth, recruiterOnly, async (req, res) => {
  try {
    const [jobs] = await pool.execute('SELECT recruiter_id FROM jobs WHERE id = ?', [
      req.params.jobId,
    ]);
    if (!jobs.length) {
      return res.status(404).json({ error: 'Job not found' });
    }
    if (jobs[0].recruiter_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only view applicants for your own jobs' });
    }

    const [applications] = await pool.execute(
      `SELECT a.id, a.job_id, a.candidate_id, a.created_at, u.name, u.email
       FROM applications a
       JOIN users u ON a.candidate_id = u.id
       WHERE a.job_id = ?
       ORDER BY a.created_at DESC`,
      [req.params.jobId]
    );
    res.json(applications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch applicants' });
  }
});

router.post('/:jobId', auth, candidateOnly, async (req, res) => {
  try {
    const [jobs] = await pool.execute('SELECT id FROM jobs WHERE id = ?', [req.params.jobId]);
    if (!jobs.length) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const [result] = await pool.execute(
      'INSERT INTO applications (job_id, candidate_id) VALUES (?, ?)',
      [req.params.jobId, req.user.id]
    );
    res.status(201).json({
      id: result.insertId,
      job_id: Number(req.params.jobId),
      candidate_id: req.user.id,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'You have already applied to this job' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to apply' });
  }
});

module.exports = router;
