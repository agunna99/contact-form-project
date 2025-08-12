// This is the updated back-end server with an API key for authentication.

// 1. Import necessary libraries
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const sqlite3 = require('sqlite3').verbose();

// 2. Initialize the Express application and define the port
const app = express();
const PORT = 3000;

// =========================================================
// NEW: Define your secret API key
// For a real application, you would store this in a separate environment file (.env)
// and not hardcode it here.
const API_KEY = 'your_super_secret_key_12345';
// =========================================================

// 3. Connect to the SQLite database
const db = new sqlite3.Database('./contact.db', (err) => {
    if (err) {
        console.error('Error connecting to database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');

        // Create the 'messages' table if it doesn't exist.
        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            message TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (createErr) => {
            if (createErr) {
                console.error('Error creating table:', createErr.message);
            } else {
                console.log('Messages table is ready.');
            }
        });
    }
});

// 4. Configure middleware
app.use(express.json());
app.use(cors());
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many requests from this IP. Please try again after 15 minutes.',
});
app.use(limiter);

// =========================================================
// NEW: API Key Authentication Middleware
// This function checks for a valid API key in the 'x-api-key' header.
const authenticateAPIKey = (req, res, next) => {
    const apiKeyFromRequest = req.headers['x-api-key'];
    if (apiKeyFromRequest && apiKeyFromRequest === API_KEY) {
        next(); // The key is valid, proceed to the next middleware/route handler.
    } else {
        res.status(401).json({ error: 'Unauthorized: Invalid or missing API key.' });
    }
};
// =========================================================

// 5. Define the API endpoint for the contact form (no change here, this is public)
app.post('/submit-contact-form', async (req, res) => {
    try {
        const { name, email, message } = req.body;
        if (!name || !email || !message) {
            return res.status(400).json({ error: 'All fields are required.' });
        }

        const sql = `INSERT INTO messages (name, email, message) VALUES (?, ?, ?)`;
        db.run(sql, [name, email, message], function(err) {
            if (err) {
                console.error('Error inserting data into database:', err.message);
                return res.status(500).json({ error: 'Database error. Please try again.' });
            }
            console.log(`A new message with ID ${this.lastID} was inserted.`);
            res.status(200).json({ message: 'Message sent successfully!' });
        });

    } catch (error) {
        console.error('Error processing contact form:', error);
        res.status(500).json({ error: 'Server error. Please try again later.' });
    }
});

// =========================================================
// NEW: Use the authentication middleware on protected routes
// We now pass 'authenticateAPIKey' before the route handler.
app.get('/messages', authenticateAPIKey, (req, res) => {
    const sql = `SELECT id, name, email, message, timestamp FROM messages ORDER BY timestamp DESC`;
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('Error retrieving messages:', err.message);
            return res.status(500).json({ error: 'Database error.' });
        }
        res.json({ messages: rows });
    });
});

app.delete('/messages/:id', authenticateAPIKey, (req, res) => {
    const { id } = req.params;
    const sql = `DELETE FROM messages WHERE id = ?`;
    db.run(sql, id, function(err) {
        if (err) {
            console.error('Error deleting message:', err.message);
            return res.status(500).json({ error: 'Database error.' });
        }
        if (this.changes > 0) {
            console.log(`Message with ID ${id} was deleted.`);
            res.status(200).json({ message: 'Message deleted successfully!' });
        } else {
            console.log(`Message with ID ${id} not found.`);
            res.status(404).json({ error: 'Message not found.' });
        }
    });
});
// =========================================================

// 8. Start the server and listen for requests
app.listen(PORT, () => {
    console.log(`Server is running and listening on http://localhost:${PORT}`);
});
