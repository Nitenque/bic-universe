// Point d'entrée de l'API Express : sessions, montage des routes, clôture périodique des événements.
require('dotenv').config();
const express = require('express');
const session = require('express-session');

const app = express();
app.use(express.json());

app.use(session({
  name: 'bic.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 1000 * 60 * 60 * 24,
  },
}));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/boosters', require('./routes/boosters'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/events', require('./routes/events'));
app.use('/api/collection', require('./routes/collection'));
app.use('/api/market', require('./routes/market'));
app.use('/api/premium', require('./routes/premium'));
app.use('/api', require('./routes/shop'));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const { settleEndedEvents } = require('./lib/events');
setInterval(() => settleEndedEvents().catch(console.error), 30 * 1000);
settleEndedEvents().catch(console.error);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
