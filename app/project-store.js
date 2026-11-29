const fs = require('node:fs');
const path = require('node:path');
const sqlite3 = require('sqlite3');
const { validateProject } = require('./project-validation');
const { validateRoute, RouteValidationError } = require('./route-validation');

const listProjectsQuery = 'SELECT id, name, base_url AS baseUrl, created_at AS createdAt FROM projects ORDER BY id DESC';
const getProjectQuery = 'SELECT id, name, base_url AS baseUrl, created_at AS createdAt FROM projects WHERE id = ?';
const insertProjectQuery = 'INSERT INTO projects (name, base_url) VALUES (?, ?)';
const deleteProjectQuery = 'DELETE FROM projects WHERE id = ?';
const routeColumns = 'routes.id, routes.project_id AS projectId, routes.path, routes.expected_status AS expectedStatus, ' +
	'routes.max_response_ms AS maxResponseMs, routes.created_at AS createdAt, ' +
	'route_checks.outcome, route_checks.http_status AS httpStatus, route_checks.response_ms AS responseMs, ' +
	'route_checks.checked_at AS checkedAt, route_checks.message';
const routeTables = ' FROM routes LEFT JOIN route_checks ON route_checks.route_id = routes.id';
const listRoutesQuery = 'SELECT ' + routeColumns + routeTables + ' WHERE routes.project_id = ? ORDER BY routes.id';
const insertRouteQuery = 'INSERT INTO routes (project_id, path, expected_status, max_response_ms) VALUES (?, ?, ?, ?)';
const deleteRouteQuery = 'DELETE FROM routes WHERE project_id = ? AND id = ?';
const getRouteQuery = 'SELECT ' + routeColumns + routeTables + ' WHERE routes.project_id = ? AND routes.id = ?';
const saveCheckQuery = `INSERT INTO route_checks (route_id, outcome, http_status, response_ms, checked_at, message)
	VALUES (?, ?, ?, ?, ?, ?)
	ON CONFLICT(route_id) DO UPDATE SET
		outcome = excluded.outcome,
		http_status = excluded.http_status,
		response_ms = excluded.response_ms,
		checked_at = excluded.checked_at,
		message = excluded.message`;

/**
 * Opens the project database and creates its schema if necessary.
 *
 * @param {string} databasePath SQLite file path, or `:memory:` for tests.
 * @returns {Promise<object>} Operations for saving and retrieving projects.
 */
async function openProjectStore(databasePath = path.join(__dirname, 'data', 'monitor.db')) {
	if (databasePath !== ':memory:') {
		fs.mkdirSync(path.dirname(databasePath), { recursive: true });
	}

	const db = await new Promise((resolve, reject) => {
		const connection = new sqlite3.Database(databasePath, (error) => {
			if (error) reject(error);
			else resolve(connection);
		});
	});

	const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
	await new Promise((resolve, reject) => {
		db.exec(schema, (error) => error ? reject(error) : resolve());
	});

	/** Returns all projects, newest first. */
	function listProjects() {
		return new Promise((resolve, reject) => {
			db.all(listProjectsQuery, (error, rows) => error ? reject(error) : resolve(rows));
		});
	}

	/** Returns one project, or null when its identifier does not exist. */
	function getProject(identifier) {
		const id = Number(identifier);
		if (!Number.isSafeInteger(id) || id < 1) return Promise.resolve(null);

		return new Promise((resolve, reject) => {
			db.get(getProjectQuery, [id], (error, row) => error ? reject(error) : resolve(row || null));
		});
	}

	/** Validates and saves a project, then returns its saved record. */
	async function addProject(input) {
		const existingProjects = await listProjects();
		const project = validateProject(input, existingProjects);
		const id = await new Promise((resolve, reject) => {
			db.run(insertProjectQuery, [project.name, project.baseUrl], function (error) {
				if (error) reject(error);
				else resolve(this.lastID);
			});
		});
		return getProject(id);
	}

	/** Removes a project and its routes and results; returns false when the ID is invalid or missing. */
	function deleteProject(identifier) {
		const id = Number(identifier);
		if (!Number.isSafeInteger(id) || id < 1) return Promise.resolve(false);
		return new Promise((resolve, reject) => {
			db.run(deleteProjectQuery, [id], function (error) {
				if (error) reject(error);
				else resolve(this.changes > 0);
			});
		});
	}

	/** Returns the routes saved under one project, in creation order. */
	function listRoutes(projectIdentifier) {
		const projectId = Number(projectIdentifier);
		if (!Number.isSafeInteger(projectId) || projectId < 1) return Promise.resolve([]);
		return new Promise((resolve, reject) => {
			db.all(listRoutesQuery, [projectId], (error, rows) => error ? reject(error) : resolve(rows));
		});
	}

	/** Returns a route only when it belongs to the requested project. */
	function getRoute(projectIdentifier, routeIdentifier) {
		const projectId = Number(projectIdentifier);
		const routeId = Number(routeIdentifier);
		if (!Number.isSafeInteger(projectId) || projectId < 1 ||
			!Number.isSafeInteger(routeId) || routeId < 1) return Promise.resolve(null);
		return new Promise((resolve, reject) => {
			db.get(getRouteQuery, [projectId, routeId],
				(error, row) => error ? reject(error) : resolve(row || null));
		});
	}

	/** Validates and saves a GET route under an existing project. */
	async function addRoute(projectIdentifier, input) {
		const project = await getProject(projectIdentifier);
		if (!project) throw new RouteValidationError('Project not found.');
		const existingRoutes = await listRoutes(project.id);
		const route = validateRoute(input, existingRoutes);
		const id = await new Promise((resolve, reject) => {
			db.run(insertRouteQuery,
				[project.id, route.path, route.expectedStatus, route.maxResponseMs],
				function (error) {
					if (error) reject(error);
					else resolve(this.lastID);
				});
		});
		return getRoute(project.id, id);
	}

	/** Removes a route in the selected project and its latest result. */
	function deleteRoute(projectIdentifier, routeIdentifier) {
		const projectId = Number(projectIdentifier);
		const routeId = Number(routeIdentifier);
		if (!Number.isSafeInteger(projectId) || projectId < 1 ||
			!Number.isSafeInteger(routeId) || routeId < 1) return Promise.resolve(false);
		return new Promise((resolve, reject) => {
			db.run(deleteRouteQuery, [projectId, routeId], function (error) {
				if (error) reject(error);
				else resolve(this.changes > 0);
			});
		});
	}

	/** Replaces the latest check result for one route in a project. */
	async function saveRouteResult(projectIdentifier, routeIdentifier, result) {
		const route = await getRoute(projectIdentifier, routeIdentifier);
		if (!route) return null;
		await new Promise((resolve, reject) => {
			db.run(saveCheckQuery,
				[route.id, result.outcome, result.httpStatus, result.responseMs, result.checkedAt, result.message],
				(error) => error ? reject(error) : resolve());
		});
		return getRoute(projectIdentifier, routeIdentifier);
	}

	/** Closes the database after use. */
	function close() {
		return new Promise((resolve, reject) => {
			db.close((error) => error ? reject(error) : resolve());
		});
	}

	return { listProjects, getProject, addProject, deleteProject,
		listRoutes, getRoute, addRoute, deleteRoute, saveRouteResult, close };
}

module.exports = { openProjectStore };
