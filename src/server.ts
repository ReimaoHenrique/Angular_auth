import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');
const UPSTREAM_SERVICES = {
  auth: 'https://ael-auth.vercel.app',
  perfil: 'https://perfil-ael.vercel.app',
} as const;

const app = express();
const angularApp = new AngularNodeAppEngine();
app.use(express.json());

function buildUpstreamHeaders(headers: express.Request['headers']): HeadersInit {
  const upstreamHeaders = new Headers();
  const authorization = headers.authorization;
  if (authorization) {
    upstreamHeaders.set('authorization', authorization);
  }

  const contentType = headers['content-type'];
  if (contentType) {
    upstreamHeaders.set('content-type', contentType);
  }

  return upstreamHeaders;
}

async function proxyRequest(
  req: express.Request,
  res: express.Response,
  targetBaseUrl: string,
): Promise<void> {
  const targetUrl = `${targetBaseUrl}${req.url}`;
  const method = req.method.toUpperCase();
  const hasBody = !['GET', 'HEAD'].includes(method);
  const requestInit: RequestInit = {
    method,
    headers: buildUpstreamHeaders(req.headers),
  };

  if (hasBody && req.body && Object.keys(req.body).length > 0) {
    requestInit.body = JSON.stringify(req.body);
  }

  try {
    const upstreamResponse = await fetch(targetUrl, requestInit);
    const rawText = await upstreamResponse.text();

    res.status(upstreamResponse.status);
    const contentType = upstreamResponse.headers.get('content-type');
    if (contentType) {
      res.setHeader('content-type', contentType);
    }
    res.send(rawText);
  } catch {
    res.status(502).json({ message: 'Falha ao conectar com microservico upstream.' });
  }
}

app.use('/api/auth', async (req, res) => {
  await proxyRequest(req, res, UPSTREAM_SERVICES.auth);
});

app.use('/api/perfil', async (req, res) => {
  await proxyRequest(req, res, UPSTREAM_SERVICES.perfil);
});

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
