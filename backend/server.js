const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 5000;
const JWT_SECRET = "blognest_secret_key_2026";
const dbPath = path.join(__dirname, "data", "db.json");

app.use(cors());
app.use(express.json());

function readDB() {
    return JSON.parse(fs.readFileSync(dbPath, "utf-8"));
}

function writeDB(data) {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({message: "Authorization token required"});
    }

    const token = authHeader.split(" ")[1];

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        return res.status(403).json({message: "Invalid or expired token"});
    }
}

app.get("/", (req, res) => {
    res.json({message: "BlogNest Backend API is running successfully!"});
});

app.post("/api/auth/register", async (req, res) => {
    try {
        const {name, email, password} = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({message: "All fields are required"});
        }

        if (password.length < 6) {
            return res.status(400).json({message: "Password must be at least 6 characters"});
        }

        const db = readDB();
        const normalizedEmail = email.toLowerCase();

        if (db.users.find(user => user.email === normalizedEmail)) {
            return res.status(409).json({message: "Email already registered"});
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.users.push({
            id: Date.now().toString(),
            name,
            email: normalizedEmail,
            password: hashedPassword
        });

        writeDB(db);

        res.status(201).json({message: "Registration successful"});
    } catch {
        res.status(500).json({message: "Server error"});
    }
});

app.post("/api/auth/login", async (req, res) => {
    try {
        const {email, password} = req.body;
        const db = readDB();
        const user = db.users.find(u => u.email === email.toLowerCase());

        if (!user) {
            return res.status(401).json({message: "Invalid email or password"});
        }

        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            return res.status(401).json({message: "Invalid email or password"});
        }

        const token = jwt.sign(
            {id: user.id, name: user.name, email: user.email},
            JWT_SECRET,
            {expiresIn: "1d"}
        );

        res.json({
            message: "Login successful",
            token,
            user: {id: user.id, name: user.name, email: user.email}
        });
    } catch {
        res.status(500).json({message: "Server error"});
    }
});

app.get("/api/blogs", (req, res) => {
    res.json(readDB().blogs);
});

app.get("/api/blogs/:id", (req, res) => {
    const blog = readDB().blogs.find(blog => blog.id === req.params.id);

    if (!blog) {
        return res.status(404).json({message: "Blog not found"});
    }

    res.json(blog);
});

app.post("/api/blogs", authenticateToken, (req, res) => {
    const {title, category, image, content} = req.body;

    if (!title || !category || !content) {
        return res.status(400).json({
            message: "Title, category and content are required"
        });
    }

    const db = readDB();

    const newBlog = {
        id: Date.now().toString(),
        title,
        category,
        image: image || "",
        content,
        author: req.user.name,
        authorId: req.user.id,
        date: new Date().toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric"
        })
    };

    db.blogs.unshift(newBlog);
    writeDB(db);

    res.status(201).json({
        message: "Blog created successfully",
        blog: newBlog
    });
});

app.delete("/api/blogs/:id", authenticateToken, (req, res) => {
    const db = readDB();
    const index = db.blogs.findIndex(blog => blog.id === req.params.id);

    if (index === -1) {
        return res.status(404).json({message: "Blog not found"});
    }

    if (db.blogs[index].authorId !== req.user.id) {
        return res.status(403).json({
            message: "You can only delete your own blogs"
        });
    }

    db.blogs.splice(index, 1);
    writeDB(db);

    res.json({message: "Blog deleted successfully"});
});

app.listen(PORT, () => {
    console.log(`BlogNest backend running on http://localhost:${PORT}`);
});
