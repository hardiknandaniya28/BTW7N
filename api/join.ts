import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleJoinRequest } from '../server/joinHandler.ts';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleJoinRequest(req, res);
}
