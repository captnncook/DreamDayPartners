import { listWeddingEvents } from "@/lib/wedding-events";
import { withErrorLogging } from "@/lib/apiErrorLogging";

export const GET = withErrorLogging(async () => Response.json({ events: await listWeddingEvents() }));
