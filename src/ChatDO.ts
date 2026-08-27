import { DurableObject } from 'cloudflare:workers';
import { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';
import { drizzle } from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';
import migrations from '../drizzle/migrations';
import { messages } from './db/schema';
import { asc, lt } from 'drizzle-orm';

const ONE_MINUTE = 60_000;
const FIVE_MINUTE = 5 * ONE_MINUTE;

export class ChatDO extends DurableObject {
	db: DrizzleSqliteDODatabase;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.db = drizzle(ctx.storage);

		void ctx.blockConcurrencyWhile(async () => {
			migrate(this.db, migrations);

			const alarm = await ctx.storage.getAlarm()
			if (alarm === null) {
				await ctx.storage.setAlarm(Date.now() + ONE_MINUTE)
			}
		});
	}

	async alarm() {
		try {
			const expirationTime = new Date(
				Date.now() - FIVE_MINUTE
			);

			const deletedMessages = await this.db
				.delete(messages)
				.where(lt(messages.createdAt, expirationTime))
				.returning({ id: messages.id });

			if (deletedMessages.length > 0) {
				const currentMessages = await this.db
					.select()
					.from(messages)
					.orderBy(asc(messages.createdAt));

				this.broadcast(JSON.stringify({
					type: 'sync',
					messages: currentMessages
				}));
			}
		} finally {
			await this.ctx.storage.setAlarm(
				Date.now() + ONE_MINUTE
			);
		}
	}

	// fetch 메소드는 DO를 서버처럼 쓸수 있게 한다
	async fetch(req: Request) {
		const url = new URL(req.url);
		const nickname = url.searchParams.get('nickname') || 'anonymous';
		const webSocketPair = new WebSocketPair();
		const [client, server] = Object.values(webSocketPair);
		this.ctx.acceptWebSocket(server);
		server.serializeAttachment({ nickname });
		const currentMessages = await this.db
			.select()
			.from(messages)
			.orderBy(asc(messages.createdAt));

		server.send(JSON.stringify({
			type: 'sync',
			messages: currentMessages
		}));

		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
		if (typeof message !== 'string') {
			ws.close(1003, 'Text messages only');
			return;
		}

		const { nickname } = ws.deserializeAttachment() as { nickname: string };
		const [record] = await this.db
			.insert(messages)
			.values({
				senderId: nickname,
				content: message
			})
			.returning();

		this.broadcast(JSON.stringify({
			type: 'append',
			message: record
		}));
	}

	broadcast(message: string) {
		this.ctx.getWebSockets().forEach((socket) => {
			socket.send(message);
		});
	}
}
