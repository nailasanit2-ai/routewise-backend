require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const { auth } = require('./auth');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'RouteWise API is running' });
});


// ---------- REGISTER ----------
app.post('/api/auth/register', async (req, res) => {
    const { name, email, password, homeArea, workOrCampusArea } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ error: "Name, email and password are required!" });
    }
    if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    try {
        const hash = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash, home_area, work_or_campus_area)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, name, email, role, home_area, work_or_campus_area`,
            [name, email.toLowerCase(), hash, homeArea || null, workOrCampusArea || null]
        );

        const user = result.rows[0];
        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

        res.status(201).json({ message: "Registered successfully!", token, user });

    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: "Email already exists" });
        }
        res.status(500).json({ error: error.message });
    }
});


// ---------- LOGIN ----------
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required!" });
    }

    try {
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const user = result.rows[0];
        const match = await bcrypt.compare(password, user.password_hash);

        if (!match) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

        res.status(200).json({
            message: "Login successful!",
            token,
            user: {
                id: user.id, name: user.name, email: user.email, role: user.role,
                home_area: user.home_area, work_or_campus_area: user.work_or_campus_area
            }
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// ---------- VIEW MY PROFILE ----------
app.get('/api/users/me', auth, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, email, role, home_area, work_or_campus_area, created_at
             FROM users WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "User not found!" });
        }

        res.status(200).json({ user: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// ---------- EDIT MY PROFILE ----------
app.put('/api/users/me', auth, async (req, res) => {
    const { name, homeArea, workOrCampusArea } = req.body;

    if (!name) {
        return res.status(400).json({ error: "Name is required!" });
    }

    try {
        const result = await pool.query(
            `UPDATE users
             SET name = $1, home_area = $2, work_or_campus_area = $3
             WHERE id = $4
             RETURNING id, name, email, role, home_area, work_or_campus_area`,
            [name, homeArea || null, workOrCampusArea || null, req.user.id]
        );

        res.status(200).json({ message: "Profile updated successfully!", user: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});