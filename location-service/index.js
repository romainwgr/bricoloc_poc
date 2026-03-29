const express = require('express')
const { Pool } = require('pg')

const app = express()
app.use(express.json())

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: 5432,
  database: 'location_db',
  user: 'bricoloc',
  password: 'bricoloc123'
})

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
  console.log('Table reservations prete')
}

app.get('/', (req, res) => {
  res.json({ message: 'Bienvenue sur BricoLoc - Service Location' })
})

app.get('/api/reservations', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM reservations ORDER BY id')
  res.json(rows)
})

app.post('/api/reservations', async (req, res) => {
  const { client_name, tool_id, date_start, date_end } = req.body
  const { rows } = await pool.query(
    'INSERT INTO reservations (client_name, tool_id, date_start, date_end) VALUES ($1,$2,$3,$4) RETURNING *',
    [client_name, tool_id, date_start, date_end]
  )
  console.log('Reservation creee : ' + rows[0].id)
  res.status(201).json(rows[0])
})

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' })
})

const PORT = process.env.PORT || 8082
app.listen(PORT, async () => {
  console.log('Location Service on port ' + PORT)
  await initDB()
})


