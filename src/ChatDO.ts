import { DurableObject } from 'cloudflare:workers';
import { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';
import { drizzle } from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';
import migrations from '../drizzle/migrations';
import { messages } from './db/schema';

export class ChatDO extends DurableObject {
	db: DrizzleSqliteDODatabase;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.db = drizzle(ctx.storage);

		void ctx.blockConcurrencyWhile(async () => {
			migrate(this.db, migrations);
		});
	}

	// fetch 메소드는 DO를 서버처럼 쓸수 있게 한다
	fetch(req: Request) {
		const url = new URL(req.url);
		const nickname = url.searchParams.get('nickname') || 'anonymous';
		const webSocketPair = new WebSocketPair();
		const [client, server] = Object.values(webSocketPair);
		this.ctx.acceptWebSocket(server);
		server.serializeAttachment({ nickname });

		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
		const { nickname } = ws.deserializeAttachment() as { nickname: string };
		await this.db.insert(messages).values({
			senderId: nickname,
			content: message.toString()
		});
		this.broadcast(message.toString(), ws);
	}

	broadcast(message: string, exclude: WebSocket) {
		this.ctx.getWebSockets().filter((socket) => socket !== exclude).forEach((socket) => {
			socket.send(message);
		});
	}
}
