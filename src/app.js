const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const { apiLimiter } = require('./middlewares/rateLimiters');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const ApiError = require('./utils/ApiError');

const app = express();
if (env.trustProxy) app.set('trust proxy', env.trustProxy);

// Uploaded files must be embeddable by the website/admin on other origins.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: (origin, cb) => {
      // no Origin header = Postman / curl / server-to-server
      if (!origin || env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) return cb(null, true);
      return cb(ApiError.forbidden(`Origin ${origin} is not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
if (env.nodeEnv === 'development' || process.env.LOG_REQUESTS) app.use(morgan('dev'));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(mongoSanitize());

app.use('/uploads', express.static(env.uploadDir, { maxAge: '7d', index: false, dotfiles: 'deny' }));

app.get('/health', (req, res) => res.json({ success: true, message: 'OK', data: { uptime: process.uptime() } }));

app.use('/api/v1', apiLimiter, require('./routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
