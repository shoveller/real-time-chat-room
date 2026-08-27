import { chatRoutes } from './hono/routes/chat';

export { ChatDO } from './ChatDO'
import { OpenAPIHono } from '@hono/zod-openapi'
import { registerDocs } from './hono/docs';

const app = new OpenAPIHono<{ Bindings: Env }>()
app.get('/', (c) => {
	return c.html(`
		<!doctype html>
		<html lang="ko">
		<head>
			<meta charset="utf-8">
			<meta name="viewport" content="width=device-width, initial-scale=1">
			<title>Real-time Chat</title>
			<style>
				body { max-width: 42rem; margin: 3rem auto; padding: 0 1rem; font-family: sans-serif; }
				form { display: flex; gap: .5rem; margin-bottom: 1rem; }
				input { min-width: 0; flex: 1; padding: .65rem; }
				button { padding: .65rem 1rem; }
				#status { margin-bottom: 1rem; color: #666; }
				#messages { min-height: 12rem; padding: 1rem 2rem; border: 1px solid #ccc; overflow-wrap: anywhere; }
				@media (max-width: 36rem) { form { flex-direction: column; } }
			</style>
		</head>
		<body>
			<h1>Real-time Chat</h1>
			<form id="connection-form">
				<input id="room-id" aria-label="Room ID" placeholder="Room ID" required>
				<input id="nickname" aria-label="Nickname" placeholder="Nickname" required>
				<button type="submit">Connect</button>
			</form>
			<p id="status">Not connected</p>
			<ul id="messages"></ul>
			<form id="message-form">
				<input id="message" aria-label="Message" placeholder="Type a message" autocomplete="off" required disabled>
				<button type="submit" disabled>Send</button>
			</form>

			<script>
				const connectionForm = document.querySelector('#connection-form')
				const messageForm = document.querySelector('#message-form')
				const messageInput = document.querySelector('#message')
				const sendButton = messageForm.querySelector('button')
				const status = document.querySelector('#status')
				const messages = document.querySelector('#messages')
				let socket

				function addMessage(text) {
					const item = document.createElement('li')
					item.textContent = text
					messages.append(item)
				}

				function renderMessage(message) {
					addMessage(message.senderId + ': ' + message.content)
				}

				connectionForm.addEventListener('submit', (event) => {
					event.preventDefault()
					socket?.close()

					const roomId = document.querySelector('#room-id').value
					const nickname = document.querySelector('#nickname').value
					const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
					const url = protocol + '//' + location.host + '/chat/' + encodeURIComponent(roomId) + '/ws?nickname=' + encodeURIComponent(nickname)

					status.textContent = 'Connecting...'
					messages.replaceChildren()
					socket = new WebSocket(url)
					socket.addEventListener('open', () => {
						status.textContent = 'Connected to room: ' + roomId
						messageInput.disabled = false
						sendButton.disabled = false
						messageInput.focus()
					})
					socket.addEventListener('message', (event) => {
						const data = JSON.parse(event.data)

						if (data.type === 'sync') {
							messages.replaceChildren()
							data.messages.forEach(renderMessage)
						}

						if (data.type === 'append') {
							renderMessage(data.message)
						}
					})
					socket.addEventListener('close', () => {
						status.textContent = 'Disconnected'
						messageInput.disabled = true
						sendButton.disabled = true
				})
					socket.addEventListener('error', () => {
						status.textContent = 'Connection error'
					})
				})

				messageForm.addEventListener('submit', (event) => {
					event.preventDefault()
					if (socket?.readyState !== WebSocket.OPEN) return

					const message = messageInput.value
					socket.send(message)
					messageInput.value = ''
				})
			</script>
		</body>
		</html>`
	)
})
app.route('/chat', chatRoutes)
registerDocs(app)

export default app
