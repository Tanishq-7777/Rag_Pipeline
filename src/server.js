import { createServer } from 'node:http'
import { buildContext } from './basic-rag/buildContext.js'
import { createEmbeddings } from './basic-rag/createEmbeddings.js'
import { generateResponseStream } from './basic-rag/generateResponse.js'
import { retriveChunks } from './basic-rag/retriveChunks.js'

const port = Number(process.env.PORT || 3000)
const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8' }
const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.FRONTEND_ORIGIN || '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  Vary: 'Origin',
}

const server = createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, corsHeaders)
    response.end()
    return
  }

  if (request.method === 'GET' && request.url === '/api/health') {
    response.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    response.end('OK')
    return
  }

  if (request.method !== 'POST' || request.url !== '/api/chat') {
    response.writeHead(404, { ...jsonHeaders, ...corsHeaders })
    response.end(JSON.stringify({ error: 'Not found' }))
    return
  }

  try {
    let body = ''
    for await (const chunk of request) {
      body += chunk
      if (body.length > 1_000_000) throw new Error('Request body too large')
    }

    const { query, history } = JSON.parse(body || '{}')
    if (typeof query !== 'string' || !query.trim()) {
      response.writeHead(400, { ...jsonHeaders, ...corsHeaders })
      response.end(JSON.stringify({ error: 'Please enter a question.' }))
      return
    }

    const userQuery = query.trim()
    const conversationHistory = Array.isArray(history)
      ? history
          .filter((message) =>
            (message?.role === 'user' || message?.role === 'assistant') &&
            typeof message.content === 'string',
          )
          .slice(-12)
          .map(({ role, content }) => ({ role, content: content.slice(0, 12000) }))
      : []
    const recentConversation = conversationHistory
      .slice(-6)
      .map(({ role, content }) => `${role}: ${content.slice(0, 1000)}`)
      .join('\n')
    const retrievalQuery = recentConversation
      ? `Recent conversation:\n${recentConversation}\n\nCurrent question:\n${userQuery}`
      : userQuery
    const [embedding] = await createEmbeddings([{ text: retrievalQuery }])
    const relevantChunks = await retriveChunks(embedding)
    const context = buildContext(relevantChunks)
    const abortController = new AbortController()

    response.on('close', () => {
      if (!response.writableEnded) abortController.abort()
    })
    response.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      ...corsHeaders,
    })
    response.flushHeaders()

    let complete = false
    try {
      for await (const delta of generateResponseStream(userQuery, context, {
        signal: abortController.signal,
        history: conversationHistory,
      })) {
        if (response.destroyed) return
        response.write(`${JSON.stringify({ delta })}\n`)
      }
      complete = true
      response.write(`${JSON.stringify({ done: true })}\n`)
      response.end()
    } catch (error) {
      if (response.destroyed) return
      response.write(`${JSON.stringify({ error: 'The response could not be completed. Please try again.' })}\n`)
      response.end()
      throw error
    }
  } catch (error) {
    console.error('Chat request failed:', error)
    if (response.headersSent || response.destroyed) return
    response.writeHead(500, { ...jsonHeaders, ...corsHeaders })
    response.end(JSON.stringify({ error: 'Something went wrong while preparing your answer. Please try again.' }))
  }
})

server.listen(port, '0.0.0.0', () => console.log(`RAG chat API listening on port ${port}`))
