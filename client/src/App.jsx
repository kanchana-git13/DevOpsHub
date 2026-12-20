import { useEffect, useState } from "react";
import "./App.css";

const API = "http://localhost:5000/api";

function App() {
  const [projects, setProjects] = useState([]);
  const [pipelines, setPipelines] = useState([]);
  const [runs, setRuns] = useState([]);
  const [selectedPipeline, setSelectedPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [pipelineName, setPipelineName] = useState("");
  const [selectedProject, setSelectedProject] = useState("1");

  async function loadDashboard() {
    try {
      const [projectResponse, pipelineResponse] = await Promise.all([
        fetch(`${API}/projects`),
        fetch(`${API}/pipelines`),
      ]);

      const projectData = await projectResponse.json();
      const pipelineData = await pipelineResponse.json();

      if (!projectData.success || !pipelineData.success) {
        throw new Error("Could not load dashboard data");
      }

      setProjects(projectData.projects);
      setPipelines(pipelineData.pipelines);

      if (pipelineData.pipelines.length > 0) {
        const currentId =
          selectedPipeline &&
          pipelineData.pipelines.some((p) => p.id === selectedPipeline)
            ? selectedPipeline
            : pipelineData.pipelines[0].id;

        setSelectedPipeline(currentId);
      } else {
        setSelectedPipeline(null);
        setRuns([]);
      }
    } catch (error) {
      setMessage("Unable to connect to backend. Check whether it is running.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRuns(pipelineId) {
    if (!pipelineId) return;

    try {
      const response = await fetch(`${API}/pipelines/${pipelineId}/runs`);
      const data = await response.json();

      if (data.success) {
        setRuns(data.runs);
      }
    } catch {
      setMessage("Could not load pipeline runs.");
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (selectedPipeline) {
      loadRuns(selectedPipeline);
    }
  }, [selectedPipeline]);

  async function addProject(e) {
    e.preventDefault();

    try {
      const response = await fetch(`${API}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName,
          description: projectDescription,
        }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setProjectName("");
      setProjectDescription("");
      setMessage("Project created successfully!");
      await loadDashboard();
    } catch (error) {
      setMessage(error.message || "Could not create project.");
    }
  }

  async function addPipeline(e) {
    e.preventDefault();

    try {
      const response = await fetch(`${API}/pipelines`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: Number(selectedProject),
          name: pipelineName,
        }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setPipelineName("");
      setMessage("Pipeline created successfully!");
      await loadDashboard();
    } catch (error) {
      setMessage(error.message || "Could not create pipeline.");
    }
  }

  async function triggerRun(pipelineId) {
    try {
      const response = await fetch(`${API}/pipelines/${pipelineId}/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trigger_type: "manual",
          commit_hash: "manual-trigger",
        }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setMessage("Pipeline run triggered successfully!");
      await loadDashboard();
      await loadRuns(pipelineId);
    } catch (error) {
      setMessage(error.message || "Could not trigger pipeline.");
    }
  }

  const totalRuns = runs.length;
  const successfulRuns = runs.filter((run) => run.status === "success").length;
  const failedRuns = runs.filter((run) => run.status === "failed").length;

  if (loading) {
    return <div className="loading">Loading DevOpsHub...</div>;
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">D</div>
          <span>DevOpsHub</span>
        </div>

        <p className="menu-heading">WORKSPACE</p>
        <a className="menu-item active" href="#dashboard">
          ▦ Dashboard
        </a>
        <a className="menu-item" href="#projects">
          ▣ Projects
        </a>
        <a className="menu-item" href="#pipelines">
          ⚙ Pipelines
        </a>
        <a className="menu-item" href="#history">
          ◷ Run History
        </a>

        <div className="sidebar-bottom">
          <span className="online-dot"></span>
          Backend Connected
          <small>localhost:5000</small>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">Workspace / Overview</p>
            <h1>Dashboard</h1>
          </div>
          <button className="refresh-btn" onClick={loadDashboard}>
            ↻ Refresh
          </button>
        </header>

        {message && (
          <div className="notice">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}

        <section className="welcome-section" id="dashboard">
          <div>
            <p className="eyebrow">DEVOPS AUTOMATION PLATFORM</p>
            <h2>Welcome to DevOpsHub 👋</h2>
            <p>Manage your projects, monitor pipelines and track execution.</p>
          </div>
          <div className="welcome-symbol">⌘</div>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <span className="stat-icon purple">▣</span>
            <p>Total Projects</p>
            <h2>{projects.length}</h2>
          </div>

          <div className="stat-card">
            <span className="stat-icon blue">⚙</span>
            <p>Total Pipelines</p>
            <h2>{pipelines.length}</h2>
          </div>

          <div className="stat-card">
            <span className="stat-icon green">✓</span>
            <p>Successful Runs</p>
            <h2>{successfulRuns}</h2>
          </div>

          <div className="stat-card">
            <span className="stat-icon red">!</span>
            <p>Failed Runs</p>
            <h2>{failedRuns}</h2>
          </div>
        </section>

        <section className="content-grid">
          <div className="panel" id="projects">
            <div className="panel-heading">
              <div>
                <h3>Projects</h3>
                <p>Manage your development projects</p>
              </div>
              <span className="count">{projects.length}</span>
            </div>

            <form onSubmit={addProject} className="form">
              <input
                placeholder="Project name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
              <input
                placeholder="Project description"
                value={projectDescription}
                onChange={(e) => setProjectDescription(e.target.value)}
              />
              <button className="primary-btn" type="submit">
                + Add Project
              </button>
            </form>

            <div className="project-list">
              {projects.map((project) => (
                <div className="project-row" key={project.id}>
                  <div className="project-icon">P</div>
                  <div>
                    <strong>{project.name}</strong>
                    <small>{project.description || "No description"}</small>
                  </div>
                  <span className="project-id">#{project.id}</span>
                </div>
              ))}

              {projects.length === 0 && (
                <p className="empty">No projects found.</p>
              )}
            </div>
          </div>

          <div className="panel" id="pipelines">
            <div className="panel-heading">
              <div>
                <h3>Pipelines</h3>
                <p>Create and trigger pipelines</p>
              </div>
              <span className="count">{pipelines.length}</span>
            </div>

            <form onSubmit={addPipeline} className="form">
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                required
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>

              <input
                placeholder="Pipeline name"
                value={pipelineName}
                onChange={(e) => setPipelineName(e.target.value)}
                required
              />

              <button
                className="primary-btn"
                type="submit"
                disabled={projects.length === 0}
              >
                + Create Pipeline
              </button>
            </form>

            <div className="pipeline-list">
              {pipelines.map((pipeline) => (
                <div
                  className={`pipeline-row ${
                    selectedPipeline === pipeline.id ? "selected" : ""
                  }`}
                  key={pipeline.id}
                  onClick={() => setSelectedPipeline(pipeline.id)}
                >
                  <div className="pipeline-info">
                    <strong>{pipeline.name}</strong>
                    <small>{pipeline.project_name}</small>
                  </div>
                  <span className={`status ${pipeline.status}`}>
                    {pipeline.status}
                  </span>
                  <button
                    className="run-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerRun(pipeline.id);
                    }}
                  >
                    ▶ Run
                  </button>
                </div>
              ))}

              {pipelines.length === 0 && (
                <p className="empty">No pipelines created yet.</p>
              )}
            </div>
          </div>
        </section>

        <section className="panel history-panel" id="history">
          <div className="panel-heading">
            <div>
              <h3>Pipeline Run History</h3>
              <p>Execution records for the selected pipeline</p>
            </div>

            <span className="count">{totalRuns} runs</span>
          </div>

          {selectedPipeline && (
            <p className="selected-label">
              Selected pipeline:{" "}
              {pipelines.find((p) => p.id === selectedPipeline)?.name}
            </p>
          )}

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>RUN ID</th>
                  <th>TRIGGER</th>
                  <th>COMMIT</th>
                  <th>STATUS</th>
                  <th>CREATED</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>#{run.id}</td>
                    <td>{run.trigger_type}</td>
                    <td>{run.commit_hash || "—"}</td>
                    <td>
                      <span className={`status ${run.status}`}>
                        {run.status}
                      </span>
                    </td>
                    <td>{new Date(run.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {runs.length === 0 && (
              <p className="empty">No runs available for this pipeline.</p>
            )}
          </div>
        </section>

        <footer>
          DevOpsHub © 2026 · Automated Build, Test and Deployment Platform
        </footer>
      </main>
    </div>
  );
}

export default App;
