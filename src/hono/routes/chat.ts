import { OpenAPIHono, z } from '@hono/zod-openapi'

export const chatRoutes = new OpenAPIHono<{ Bindings: Env }>()

const roomParamsSchema = z.object({
	roomId: z.string().meta({ description: '채팅방 아이디' })
})

// 웹소켓 전용 엔드포인트를 만들어야 웹소켓을 문서화할수 있다.
chatRoutes.get('/:roomId/ws', async (c) => {
	const roomId = c.req.param('roomId')
	const upgrade = c.req.header('Upgrade') === 'websocket'
	if (roomId && upgrade) {
		const stub = c.env.CHAT.getByName(roomId)

		return stub.fetch(c.req.raw)
	}

	return c.text('WebSocket upgrade required', 426, {
		Upgrade: 'websocket'
	})
})

// 웹소켓 정보는 수동으로 문서화한다
chatRoutes.openAPIRegistry.registerPath({
	method: 'get',
	path: '/{roomId}/ws',
	summary: '채팅방 WebSocket 연결',
	request: {
		params: roomParamsSchema,
		headers: z.object({
			Upgrade: z.literal('websocket')
		})
	},
	responses: {
		101: {
			description: 'WebSocket 연결 성공'
		},
		426: {
			description: 'WebSocket 업그레이드 요청 필요'
		}
	}
})
