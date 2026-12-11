const express = require('express');
const cors = require('cors');

const accessRoutes = require('./routes/access.routes');
const authRoutes = require('./routes/auth.routes');
const rfidRoutes = require('./routes/rfid.routes');
const usersRoutes = require('./routes/users.routes');
const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/access', accessRoutes);
app.use('/api/rfid', rfidRoutes);
app.use('/api/users', usersRoutes);

module.exports = app;