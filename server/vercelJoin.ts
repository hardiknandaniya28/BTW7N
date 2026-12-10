import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleJoinRequest } from './joinHandler.ts';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    await handleJoinRequest(req, res);
  } catch (err) {
    console.error('[join-api] Unhandled server error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          ok: false,
          error:
            'could not send right now. your note is still here — please try again in a moment.',
        }),
      );
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}
