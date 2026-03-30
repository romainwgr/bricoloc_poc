const express = require('express')
const { Pool } = require('pg')
const amqp = require('amqplib')

const app = express()
app.use(express.json())

const promClient = require('prom-client')

promClient.collectDefaultMetrics()

const httpRequests = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status']
})
app.use((req, res, next) => {
  res.on('finish', () => {
    httpRequests.inc({ method: req.method, route: req.path, status: res.statusCode })
  })
  next()
})

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: 5432,
  database: 'location_db',
  user: 'bricoloc',
  password: 'bricoloc123'
})

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672'
let channel

async function initRabbitMQ() {
  let retries = 10
  while (retries > 0) {
    try {
      const connection = await amqp.connect(RABBITMQ_URL)
      channel = await connection.createChannel()
      await channel.assertExchange('bricoloc.exchange', 'topic', { durable: false })
      break
    } catch (error) {
      retries--
      await wait(3000)
    }
  }
}

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reservations (
      id SERIAL PRIMARY KEY,
      client_name VARCHAR(255),
      tool_id INTEGER,
      date_start DATE,
      date_end DATE,
      status VARCHAR(50) DEFAULT 'CONFIRMED'
    )
  `)
}

app.get('/', (req, res) => {
  res.json({ message: 'Bienvenue sur BricoLoc - Service Location' })
})

app.get('/api/reservations', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM reservations ORDER BY id')
  res.json(rows)
})

app.post('/api/reservations', async (req, res) => {
  const { client_name, tool_id, date_start, date_end, quantite } = req.body
  const { rows } = await pool.query(
    'INSERT INTO reservations (client_name, tool_id, date_start, date_end) VALUES ($1,$2,$3,$4) RETURNING *',
    [client_name, tool_id, date_start, date_end]
  )
  
  if (channel) {
    const event = { tool_id: tool_id, quantite: quantite || 1 }
    channel.publish('bricoloc.exchange', 'reservation.created', Buffer.from(JSON.stringify(event)))
  }

  res.status(201).json(rows[0])
})


app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType)
  res.end(await promClient.register.metrics())
})
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' })
})

const PORT = process.env.PORT || 8082
app.listen(PORT, async () => {
  console.log('Location Service on port ' + PORT)
  await initDB()
  await initRabbitMQ()
})
