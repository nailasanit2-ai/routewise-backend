require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const { auth, isAdmin } = require('./auth');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'RouteWise API is running' });
});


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


const MODES = ['Tro-tro', 'Shared Taxi', 'Bus'];

app.get('/api/routes', async (req, res) => {
    const { origin, destination, mode, minFare, maxFare } = req.query;

    let sql = `SELECT * FROM routes WHERE status = 'approved'`;
    const params = [];

    if (origin) {
        params.push(`%${origin}%`);
        sql += ` AND origin ILIKE $${params.length}`;
    }
    if (destination) {
        params.push(`%${destination}%`);
        sql += ` AND destination ILIKE $${params.length}`;
    }
    if (mode) {
        params.push(mode);
        sql += ` AND mode = $${params.length}`;
    }
    if (minFare) {
        params.push(minFare);
        sql += ` AND fare >= $${params.length}`;
    }
    if (maxFare) {
        params.push(maxFare);
        sql += ` AND fare <= $${params.length}`;
    }

    sql += ' ORDER BY origin ASC';

    try {
        const result = await pool.query(sql, params);
        res.status(200).json({ routes: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/routes/:id', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * FROM routes WHERE id = $1 AND status = 'approved'`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Route not found!" });
        }

        res.status(200).json({ route: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/routes', auth, async (req, res) => {
    const { origin, destination, mode, fare, travelTimeMins, peakNote } = req.body;

    if (!origin || !destination || !mode || fare === undefined || !travelTimeMins) {
        return res.status(400).json({ error: "Origin, destination, mode, fare and travel time are required!" });
    }
    if (!MODES.includes(mode)) {
        return res.status(400).json({ error: "Mode must be Tro-tro, Shared Taxi or Bus" });
    }
    if (Number(fare) < 0 || Number(travelTimeMins) <= 0) {
        return res.status(400).json({ error: "Fare and travel time must be valid numbers" });
    }

    const status = req.user.role === 'admin' ? 'approved' : 'pending';

    try {
        const result = await pool.query(
            `INSERT INTO routes (origin, destination, mode, fare, travel_time_mins, peak_note, status, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [origin, destination, mode, fare, travelTimeMins, peakNote || null, status, req.user.id]
        );

        res.status(201).json({
            message: status === 'approved'
                ? "Route added successfully!"
                : "Route submitted! It will appear once an admin approves it.",
            route: result.rows[0]
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/users/me/saved', auth, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT r.* FROM saved_routes s
             JOIN routes r ON r.id = s.route_id
             WHERE s.user_id = $1 AND r.status = 'approved'
             ORDER BY r.origin ASC`,
            [req.user.id]
        );
        res.status(200).json({ routes: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


app.post('/api/routes/:id/save', auth, async (req, res) => {
    try {
        await pool.query(
            `INSERT INTO saved_routes (user_id, route_id) VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [req.user.id, req.params.id]
        );
        res.status(201).json({ message: "Route saved!" });
    } catch (error) {
        // 23503 = the route id does not exist
        if (error.code === '23503') {
            return res.status(404).json({ error: "Route not found!" });
        }
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/routes/:id/save', auth, async (req, res) => {
    try {
        await pool.query(
            'DELETE FROM saved_routes WHERE user_id = $1 AND route_id = $2',
            [req.user.id, req.params.id]
        );
        res.status(200).json({ message: "Route removed from saved!" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

const DELAY_TYPES = ['Traffic', 'Queue', 'Delay'];


app.get('/api/routes/:id/delays', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT d.id, d.delay_type, d.note, d.created_at, u.name AS reported_by
             FROM delay_reports d
             LEFT JOIN users u ON u.id = d.user_id
             WHERE d.route_id = $1 AND d.flagged = FALSE
             ORDER BY d.created_at DESC
             LIMIT 20`,
            [req.params.id]
        );
        res.status(200).json({ delays: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/routes/:id/delays', auth, async (req, res) => {
    const { delayType, note } = req.body;

    if (!delayType || !DELAY_TYPES.includes(delayType)) {
        return res.status(400).json({ error: "Delay type must be Traffic, Queue or Delay" });
    }

    try {
        const route = await pool.query(
            `SELECT id FROM routes WHERE id = $1 AND status = 'approved'`,
            [req.params.id]
        );
        if (route.rows.length === 0) {
            return res.status(404).json({ error: "Route not found!" });
        }

        const result = await pool.query(
            `INSERT INTO delay_reports (route_id, user_id, delay_type, note)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [req.params.id, req.user.id, delayType, note || null]
        );

        res.status(201).json({ message: "Delay update posted!", delay: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/guides', async (req, res) => {
    const { category, q } = req.query;

    let sql = 'SELECT * FROM safety_guides WHERE 1=1';
    const params = [];

    if (category) {
        params.push(category);
        sql += ` AND category = $${params.length}`;
    }
    if (q) {
        params.push(`%${q}%`);
        sql += ` AND (title ILIKE $${params.length} OR content ILIKE $${params.length})`;
    }

    sql += ' ORDER BY title ASC';

    try {
        const result = await pool.query(sql, params);
        res.status(200).json({ guides: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/guides/categories', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT DISTINCT category FROM safety_guides ORDER BY category ASC'
        );
        res.status(200).json({ categories: result.rows.map(row => row.category) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/users/me/bookmarks', auth, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT g.* FROM bookmarked_guides b
             JOIN safety_guides g ON g.id = b.guide_id
             WHERE b.user_id = $1
             ORDER BY g.title ASC`,
            [req.user.id]
        );
        res.status(200).json({ guides: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/guides/:id/bookmark', auth, async (req, res) => {
    try {
        await pool.query(
            `INSERT INTO bookmarked_guides (user_id, guide_id) VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [req.user.id, req.params.id]
        );
        res.status(201).json({ message: "Guide bookmarked!" });
    } catch (error) {
        // 23503 = the guide id does not exist
        if (error.code === '23503') {
            return res.status(404).json({ error: "Guide not found!" });
        }
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/guides/:id/bookmark', auth, async (req, res) => {
    try {
        await pool.query(
            'DELETE FROM bookmarked_guides WHERE user_id = $1 AND guide_id = $2',
            [req.user.id, req.params.id]
        );
        res.status(200).json({ message: "Bookmark removed!" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/routes', auth, isAdmin, async (req, res) => {
    const { status } = req.query;

    try {
        const result = status
            ? await pool.query('SELECT * FROM routes WHERE status = $1 ORDER BY created_at DESC', [status])
            : await pool.query('SELECT * FROM routes ORDER BY created_at DESC');

        res.status(200).json({ routes: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


app.put('/api/admin/routes/:id', auth, isAdmin, async (req, res) => {
    const { origin, destination, mode, fare, travelTimeMins, peakNote } = req.body;

    if (!origin || !destination || !mode || fare === undefined || !travelTimeMins) {
        return res.status(400).json({ error: "All the fields are required!" });
    }
    if (!MODES.includes(mode)) {
        return res.status(400).json({ error: "Mode must be Tro-tro, Shared Taxi or Bus" });
    }

    try {
        const result = await pool.query(
            `UPDATE routes
             SET origin = $1, destination = $2, mode = $3, fare = $4,
                 travel_time_mins = $5, peak_note = $6
             WHERE id = $7
             RETURNING *`,
            [origin, destination, mode, fare, travelTimeMins, peakNote || null, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Route not found!" });
        }

        res.status(200).json({ message: "Route updated successfully!", route: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.patch('/api/admin/routes/:id/approve', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `UPDATE routes SET status = 'approved' WHERE id = $1 RETURNING *`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Route not found!" });
        }

        res.status(200).json({ message: "Route approved!", route: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/admin/routes/:id', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM routes WHERE id = $1 RETURNING *',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Route not found!" });
        }

        res.status(200).json({ message: "Route deleted successfully!", route: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/delays', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT d.*, r.origin, r.destination, u.name AS reported_by
             FROM delay_reports d
             JOIN routes r ON r.id = d.route_id
             LEFT JOIN users u ON u.id = d.user_id
             ORDER BY d.created_at DESC`
        );
        res.status(200).json({ delays: result.rows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.patch('/api/admin/delays/:id/flag', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            'UPDATE delay_reports SET flagged = NOT flagged WHERE id = $1 RETURNING *',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Delay report not found!" });
        }

        res.status(200).json({ message: "Flag updated!", delay: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/admin/delays/:id', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM delay_reports WHERE id = $1 RETURNING *',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Delay report not found!" });
        }

        res.status(200).json({ message: "Delay report deleted!" });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/admin/guides', auth, isAdmin, async (req, res) => {
    const { title, category, content } = req.body;

    if (!title || !category || !content) {
        return res.status(400).json({ error: "Title, category and content are required!" });
    }

    try {
        const result = await pool.query(
            `INSERT INTO safety_guides (title, category, content, created_by)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [title, category, content, req.user.id]
        );
        res.status(201).json({ message: "Guide created!", guide: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/admin/guides/:id', auth, isAdmin, async (req, res) => {
    const { title, category, content } = req.body;

    if (!title || !category || !content) {
        return res.status(400).json({ error: "Title, category and content are required!" });
    }

    try {
        const result = await pool.query(
            `UPDATE safety_guides
             SET title = $1, category = $2, content = $3
             WHERE id = $4
             RETURNING *`,
            [title, category, content, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Guide not found!" });
        }

        res.status(200).json({ message: "Guide updated!", guide: result.rows[0] });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/admin/guides/:id', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM safety_guides WHERE id = $1 RETURNING *',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Guide not found!" });
        }

        res.status(200).json({ message: "Guide deleted!" });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/admin/stats', auth, isAdmin, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                (SELECT COUNT(*) FROM routes WHERE status = 'approved')::int AS total_routes,
                (SELECT COUNT(*) FROM routes WHERE status = 'pending')::int AS pending_routes,
                (SELECT COUNT(*) FROM delay_reports)::int AS delay_updates_logged,
                (SELECT COUNT(DISTINCT user_id) FROM delay_reports
                    WHERE created_at > NOW() - INTERVAL '7 days')::int AS active_commuters,
                (SELECT COUNT(*) FROM users)::int AS registered_users`
        );
        res.status(200).json({ stats: result.rows[0] });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});