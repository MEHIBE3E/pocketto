import type { AgentResult, TurnInput } from "@/lib/types";
import { localTurn } from "@/lib/agent-core";

/** Capacitor builds never call the server function. */
export async function agentTurn(args: {
  data: TurnInput;
  signal?: AbortSignal;
}): Promise<AgentResult> {
  return localTurn(args.data);
}
