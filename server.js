const path = require('path');
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');

const app = express();
const PORT = process.env.PORT || 3000;

// middlewares
app.use(morgan('dev'));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(session({
  secret: 'casa-lar-secret',
  resave: false,
  saveUninitialized: false
}));

// auth middleware
function requireAuth(req, res, next) {
  if (req.session && req.session.user === 'admin') return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

// routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/children', require('./routes/children'));
app.use('/api/normas', require('./routes/normas'));
app.use('/api/educadores', require('./routes/educadores'));
app.use('/api/registros', require('./routes/registros'));
app.use('/api/dashboard', require('./routes/dashboard'));

// static frontend
app.use('/', express.static(path.join(__dirname, 'public')));

// simple protected example route
app.get('/api/secure', requireAuth, (req, res) => {
  res.json({ ok: true, user: req.session.user });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Casa-lar server running on http://localhost:${PORT}`);
});
