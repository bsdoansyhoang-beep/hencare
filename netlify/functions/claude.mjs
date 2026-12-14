// Netlify Function: /.netlify/functions/claude (và /api/claude qua redirect trong netlify.toml)
import { handleClaudeRequest } from "../../server/claude-handler.mjs";

export default handleClaudeRequest;
