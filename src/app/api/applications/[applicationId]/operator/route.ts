import { handle } from "@/server/http";
import {
  operatorSettings,
  operatorSettingsSchema,
  saveOperatorSettings,
  listExecutions,
} from "@/server/operator-execution";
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
export function POST(request: Request, context: Context) {
  return handle(async () => {
    const settings = operatorSettingsSchema.parse(await request.json());
    return await saveOperatorSettings(
      (await context.params).applicationId,
      settings,
    );
  });
}
