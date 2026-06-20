require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const authRoutes = require('./routes/auth');
const jobsRoutes = require('./routes/jobs');
const applicationsRoutes = require('./routes/applications');

const app = express();

const corsOptions = {
  origin(origin, callback) {
    const allowed = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:5500',
      'http://127.0.0.1:5500',
      'http://localhost:8080',
      'http://127.0.0.1:8080',
    ];
    // Allow same-origin and local HTML file previews (no Origin header)
    if (!origin || allowed.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/applications', applicationsRoutes);
app.use(express.static(path.join(__dirname, 'frontend')));

pool
  .getConnection()
  .then((c) => c.ping().then(() => c.release()))
  .then(() => {
    const port = process.env.PORT || 3000;
    app.listen(port, () => console.log(`Server on port ${port}`));
    console.log('MySQL connected');
  })
  .catch((e) => {
    console.error('MySQL:', e.message);
    process.exit(1);
  });
