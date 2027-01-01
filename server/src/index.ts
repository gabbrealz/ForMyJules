import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import { SESSION_COOKIE_NAME, config, cookieOptions, isOriginAllowed } from './config';
import { requestLogger } from './middlewares/logger';
import { isRelayConfigured } from './services/rtc';
import adminRouter from './routes/admin';
import authRouter from './routes/auth';
import photosRouter from './routes/photos';
import rtcRouter from './routes/rtc';
import uploadsRouter from './routes/sign-upload';
import userRouter from './routes/user';
import { attachWebSocketServer } from './sockets';

async function main() {
  await mongoose.connect(config.mongoUri);

  const app = express();

  // Keep-alive ping target. Registered first so it skips logging, sessions and the database.
  app.get('/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').send('ok');
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
    })
  );

  // Render terminates TLS in front of the app; without this, `secure` cookies are never set.
  if (config.isProd || config.secureCookies) app.set('trust proxy', 1);

  // Middleware to parse JSON
  app.use(express.json());

  // Middleware for console logging requests
  app.use(requestLogger);

  // Sessions are stored in MongoDB (the default MemoryStore leaks memory and loses
  // every session on each restart/deploy).
  // Kept in a variable so the WebSocket upgrade can run the exact same middleware.
  const sessionParser = session({
    name: SESSION_COOKIE_NAME,
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false, // no cookie is issued until we actually put something in the session
    store: MongoStore.create({
      mongoUrl: config.mongoUri,
      ttl: config.sessionMaxAgeMs / 1000,
    }),
    cookie: { ...cookieOptions, maxAge: config.sessionMaxAgeMs },
  });
  app.use(sessionParser);

  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/photos', photosRouter);
  app.use('/api/rtc', rtcRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/users', userRouter);

  // Express 5 forwards rejected promises from async handlers here.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;

    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : 'Bad request' });
  });

  // Start Server
  const server = app.listen(config.port, () => {
    console.log(`Server is running at http://localhost:${config.port}`);
    if (!isRelayConfigured()) {
      console.warn(
        'Photobooth: no TURN relay (METERED_APP_NAME / METERED_API_KEY unset). Live previews work only where a direct connection is possible.',
      );
    }
    if (config.allowLanOrigins) {
      console.log('Dev: origins on private networks are allowed (ALLOW_LAN_ORIGINS).');
    }
  });

  // WebSockets share the HTTP server (and its port) and the session middleware above.
  const sockets = attachWebSocketServer(server, sessionParser);

  // Render sends SIGTERM on deploy: close sockets with 1001 so clients reconnect immediately.
  process.once('SIGTERM', () => {
    sockets.close();
    server.close(() => process.exit(0));
    server.closeIdleConnections(); // otherwise idle keep-alive connections delay the exit
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
