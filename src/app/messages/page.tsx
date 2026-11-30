import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { config } from "@/lib/config";
import { MessageTable } from "@/components/MessageTable";

export default function Messages() {
  const rows = getDb().select().from(schema.messages).orderBy(desc(schema.messages.id)).limit(200).all();
  const dry = config.smsProvider === "dryrun";
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Messages</h1>
          <p>{dry ? "Everything in and out. In dry run this is the outbox: what would have been sent." : "Everything in and out, newest first."}</p>
        </div>
      </div>
      <MessageTable rows={rows} />
    </>
  );
}
