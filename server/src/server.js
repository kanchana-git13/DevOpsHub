const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

// MySQL connection
const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: false,
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Home route
app.get("/", (req, res) => {
  res.json({
    message: "Welcome to DevOpsHub Backend!",
    status: "Running",
  });
});

// Backend health
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "DevOpsHub backend is healthy!",
    status: "OK",
  });
});

// Database health
app.get("/api/db-health", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT DATABASE() AS database_name");

    res.json({
      success: true,
      database: rows[0].database_name,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// GET all projects
app.get("/api/projects", async (req, res) => {
  try {
    const [projects] = await db.query(
      "SELECT * FROM projects ORDER BY id DESC",
    );

    res.json({ success: true, projects });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ADD project
app.post("/api/projects", async (req, res) => {
  try {
    const { name, description, repository_url } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required",
      });
    }

    const [result] = await db.query(
      `INSERT INTO projects
            (name, description, repository_url)
            VALUES (?, ?, ?)`,
      [name.trim(), description || null, repository_url || null],
    );

    res.status(201).json({
      success: true,
      message: "Project added successfully!",
      projectId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// UPDATE project
app.put("/api/projects/:id", async (req, res) => {
  try {
    const { name, description, repository_url } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required",
      });
    }

    const [result] = await db.query(
      `UPDATE projects
            SET name = ?, description = ?, repository_url = ?
            WHERE id = ?`,
      [name.trim(), description || null, repository_url || null, req.params.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    res.json({
      success: true,
      message: "Project updated successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// DELETE project
app.delete("/api/projects/:id", async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM projects WHERE id = ?", [
      req.params.id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    res.json({
      success: true,
      message: "Project deleted successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Could not delete project. It may have pipelines linked to it.",
    });
  }
});

// GET all pipelines
app.get("/api/pipelines", async (req, res) => {
  try {
    const [pipelines] = await db.query(
      `SELECT pipelines.*, projects.name AS project_name
            FROM pipelines
            JOIN projects ON pipelines.project_id = projects.id
            ORDER BY pipelines.id DESC`,
    );

    res.json({ success: true, pipelines });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// CREATE pipeline
app.post("/api/pipelines", async (req, res) => {
  try {
    const { project_id, name } = req.body;

    if (!project_id || !name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project ID and pipeline name are required",
      });
    }

    const [result] = await db.query(
      `INSERT INTO pipelines (project_id, name, status)
            VALUES (?, ?, 'idle')`,
      [project_id, name.trim()],
    );

    res.status(201).json({
      success: true,
      message: "Pipeline created successfully!",
      pipelineId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// GET pipeline runs
app.get("/api/pipelines/:id/runs", async (req, res) => {
  try {
    const [runs] = await db.query(
      `SELECT * FROM pipeline_runs
            WHERE pipeline_id = ?
            ORDER BY id DESC`,
      [req.params.id],
    );

    res.json({ success: true, runs });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// TRIGGER a pipeline run
app.post("/api/pipelines/:id/runs", async (req, res) => {
  try {
    const { trigger_type, commit_hash } = req.body;

    const [pipelines] = await db.query(
      "SELECT id FROM pipelines WHERE id = ?",
      [req.params.id],
    );

    if (pipelines.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pipeline not found",
      });
    }

    const [result] = await db.query(
      `INSERT INTO pipeline_runs
            (pipeline_id, status, trigger_type, commit_hash, started_at)
            VALUES (?, 'queued', ?, ?, NOW())`,
      [req.params.id, trigger_type || "manual", commit_hash || null],
    );

    await db.query("UPDATE pipelines SET status = 'queued' WHERE id = ?", [
      req.params.id,
    ]);

    res.status(201).json({
      success: true,
      message: "Pipeline run created successfully!",
      runId: result.insertId,
      status: "queued",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// UPDATE pipeline run status
app.patch("/api/pipeline-runs/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ["queued", "running", "success", "failed"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid pipeline status",
      });
    }

    const [runs] = await db.query(
      "SELECT pipeline_id FROM pipeline_runs WHERE id = ?",
      [req.params.id],
    );

    if (runs.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pipeline run not found",
      });
    }

    const finishedAt = ["success", "failed"].includes(status)
      ? new Date()
      : null;

    await db.query(
      `UPDATE pipeline_runs
            SET status = ?,
            finished_at = ?
            WHERE id = ?`,
      [status, finishedAt, req.params.id],
    );

    await db.query("UPDATE pipelines SET status = ? WHERE id = ?", [
      status,
      runs[0].pipeline_id,
    ]);

    res.json({
      success: true,
      message: "Pipeline run status updated!",
      status,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Start server
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    const connection = await db.getConnection();

    console.log("MySQL database connected successfully!");

    connection.release();

    app.listen(PORT, () => {
      console.log(`DevOpsHub backend running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("MySQL connection failed:", error.message);
    process.exit(1);
  }
}

startServer();
