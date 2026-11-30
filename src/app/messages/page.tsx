import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { MessageTable } from "@/components/MessageTable";

export default function Messages() {
  const rows = getDb().select().from(schema.messages).orderBy(desc(schema.messages.id)).limit(300).all();
  return (
    <>
      <h1>Messages</h1>
      <p className="muted">Everything in and out. In dry run mode this is the outbox: what would have been sent.</p>
      <MessageTable rows={rows} />
    </>
  );
}
