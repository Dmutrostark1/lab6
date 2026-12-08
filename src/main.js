require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');

const db = require('./db');
const { AppError } = require('./errors');
const linksRouter = require('./routes/links');
const redirectRouter = require('./routes/redirect');

const app = express();
const PORT = Number(process.env.PORT) || 8080;

const openapiPath = path.join(__dirname, '..', 'openapi.yaml');
const openapiSpec = YAML.parse(fs.readFileSync(openapiPath, 'utf8'));

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
});

app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await db.one('SELECT 1 AS ok');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check error:', err.message);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));
app.get('/openapi.json', (req, res) => res.json(openapiSpec));

app.use('/api/links', linksRouter);
app.use('/', redirectRouter);

app.use((req, res) => {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: 'Маршрут не знайдено',
  });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'INVALID_JSON',
      message: 'Некоректний формат JSON у тілі запиту',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.errorCode,
      message: err.message,
    });
  }

  console.error(err);
  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'Внутрішня помилка сервера',
  });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`Swagger UI: http://localhost:${PORT}/docs`);
});