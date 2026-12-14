// Vercel Function: /api/claude
import { handleClaudeRequest } from "../server/claude-handler.mjs";

export const config = { maxDuration: 60 };

export function POST(request) {
  return handleClaudeRequest(request);
}

export function GET(request) {
  return handleClaudeRequest(request);
}
