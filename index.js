// index.js
require('dotenv').config();
const express = require('express');
const bcrypt = require('bcrypt');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// --- Rotas de usuários ---

// Criar usuário
app.post('/users', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email e password são obrigatórios' });
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    const result = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at',
      [name, email, password_hash]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') { // unique_violation
      return res.status(409).json({ error: 'Email já cadastrado' });
    }
    console.error(err);
    res.status(500).json({ error: 'Erro no servidor' });
  }
});

// Listar usuários (sem senha)
app.get('/users', async (req, res) => {
  try {
    const result = await db.query('SELECT id, name, email, created_at FROM users ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro no servidor' });
  }
});

// --- Rotas de vendas ---

// Criar venda
app.post('/sales', async (req, res) => {
  try {
    const { user_id, product, quantity, total } = req.body;
    if (!user_id || !product || !quantity || total === undefined) {
      return res.status(400).json({ error: 'user_id, product, quantity e total são obrigatórios' });
    }

    // Optionally check if user exists
    const userRes = await db.query('SELECT id FROM users WHERE id = $1', [user_id]);
    if (userRes.rowCount === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    const result = await db.query(
      'INSERT INTO sales (user_id, product, quantity, total) VALUES ($1, $2, $3, $4) RETURNING *',
      [user_id, product, quantity, total]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro no servidor' });
  }
});

// Listar vendas (com nome do usuário)
app.get('/sales', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT s.id, s.product, s.quantity, s.total, s.created_at, u.id AS user_id, u.name AS user_name, u.email AS user_email
      FROM sales s
      JOIN users u ON s.user_id = u.id
      ORDER BY s.id
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro no servidor' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
