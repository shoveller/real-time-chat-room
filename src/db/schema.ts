import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { createSelectSchema } from 'drizzle-orm/zod';

export const messages = sqliteTable('messages', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	senderId: text('sender_id').notNull(),
	content: text('content').notNull(),
	createdAt: integer('created_at', {
		mode: 'timestamp_ms'
	}).notNull().$defaultFn(() => new Date())
}, (table) => [index('messages_created_at_idx').on(table.createdAt)]);

export const messageSchema = createSelectSchema(messages)
