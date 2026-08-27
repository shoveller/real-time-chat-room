import { swaggerUI } from '@hono/swagger-ui'
import type { OpenAPIHono } from '@hono/zod-openapi'

export function registerDocs(app: OpenAPIHono<{ Bindings: Env }>) {
	app.doc('/doc', {
		openapi: '3.0.0',
		info: {
			version: '1.0.0',
			title: 'My API'
		}
	})
	app.get('/ui', swaggerUI({ url: '/doc' }))
}
