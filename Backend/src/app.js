import express from 'express';
import cors from 'cors'; import helmet from 'helmet'; import cookieParser from 'cookie-parser'; import morgan from 'morgan';
import rateLimit from 'express-rate-limit'; import routes from './routes/index.js';

const app = express();
app.set('trust proxy', 1); app.use(helmet()); app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '200kb' })); app.use(cookieParser()); app.use(morgan('dev'));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' })); app.use('/api', routes);
app.use((err, _req, res, _next) => { console.error(err); const duplicate = err?.code === 11000; res.status(duplicate ? 409 : err.status || 500).json({ message: duplicate ? 'That unique value is already in use' : err.message || 'Something went wrong' }); });
export default app;

