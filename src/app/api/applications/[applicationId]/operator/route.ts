import { handle } from "@/server/http";
import {
  operatorSettings,
  operatorSettingsSchema,
  saveOperatorSettings,
  listExecutions,
} from "@/server/operator-execution";
import { parseJsonRequest } from "@/server/schemas";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ applicationId: string }> };
export function GET(request: Request, context: Context) {
  return handle(async () => {
    const { applicationId } = await context.params;
    const settings = await operatorSettings(applicationId);
    if (new URL(request.url).searchParams.get("settingsOnly") === "1")
      return { settings };
    return {
      settings,
      executions: await listExecutions(applicationId),
    };
  });
}
/**
 * The permission mode, and only that. The server is set by the paths that
 * verify it; a browser holding an older snapshot must not be able to write
 * it back over a newly connected one, or choose the key files SSH uses.
 */
const permissionChange = operatorSettingsSchema
  .pick({ permissionMode: true })
  .strict();
export function POST(request: Request, context: Context) {
  return handle(async () => {
    const { permissionMode } = await parseJsonRequest(
      request,
      permissionChange,
    );
    return await saveOperatorSettings((await context.params).applicationId, {
      permissionMode,
    });
  });
}
