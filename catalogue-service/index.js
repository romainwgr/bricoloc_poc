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
  database: 'catalogue_db',
  user: 'bricoloc',
  password: 'bricoloc123'
})

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672'

async function initRabbitMQ() {
  let retries = 10
  while (retries > 0) {
    try {
      const connection = await amqp.connect(RABBITMQ_URL)
      const channel = await connection.createChannel()
      
      await channel.assertExchange('bricoloc.exchange', 'topic', { durable: false })
      const q = await channel.assertQueue('reservation_queue', { durable: false })
      await channel.bindQueue(q.queue, 'bricoloc.exchange', 'reservation.created')

      channel.consume(q.queue, async (msg) => {
        if (msg !== null) {
          const event = JSON.parse(msg.content.toString())
          await pool.query('UPDATE tools SET stock = stock - $1 WHERE id = $2 AND stock >= $1', [event.quantite, event.tool_id])
          channel.ack(msg)
        }
      })
      break
    } catch (error) {
      retries--
      await wait(3000)
    }
  }
}

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tools (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255),
      category VARCHAR(100),
      price DECIMAL(10,2),
      stock INTEGER
    )
  `)

  const { rows } = await pool.query('SELECT COUNT(*) FROM tools')
  if (parseInt(rows[0].count) === 0) {
    const tools = [
      ['Perceuse-visseuse', 'Perceuses', 15, 10],
      ['Perceuse a percussion', 'Perceuses', 18, 7],
      ['Scie puissante', 'Scies', 25, 5],
      ['Ponceuse en bois', 'Ponceuses', 12, 8],
      ['Betonniere en or massif', 'Betonniere', 5000, 1],
    ]
    for (const [name, category, price, stock] of tools) {
      await pool.query(
        'INSERT INTO tools (name, category, price, stock) VALUES ($1,$2,$3,$4)',
        [name, category, price, stock]
      )
    }
  }
}

app.get('/', (req, res) => {
  res.json({ message: 'Bienvenue sur BricoLoc - Service Catalogue' })
})

app.get('/api/tools', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM tools ORDER BY id')
  res.json(rows)
})

app.get('/api/tools/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM tools WHERE id = $1', [req.params.id])
  if (rows.length === 0) return res.status(404).json({ error: 'Tool not found' })
  res.json(rows[0])
})

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', promClient.register.contentType)
  res.end(await promClient.register.metrics())
})

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' })
})

const PORT = process.env.PORT || 8081
app.listen(PORT, async () => {
  console.log('Catalogue Service on port ' + PORT)
  await initDB()
  await initRabbitMQ()
})
