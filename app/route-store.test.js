const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sqlite3 = require('sqlite3');
const { openProjectStore } = require('./project-store');

test('saves routes under their own projects', async () => {
	const store = await openProjectStore(':memory:');
	try {
		const firstProject = await store.addProject({ name: 'First', baseUrl: 'https://first.example' });
		const secondProject = await store.addProject({ name: 'Second', baseUrl: 'https://second.example' });
		const firstRoute = await store.addRoute(firstProject.id, {
			path: '/health', expectedStatus: '200', maxResponseMs: '500'
		});
		await store.addRoute(secondProject.id, {
			path: '/health', expectedStatus: '204', maxResponseMs: '1000'
		});

		assert.equal(firstRoute.projectId, firstProject.id);
		assert.equal(firstRoute.expectedStatus, 200);
		assert.equal((await store.listRoutes(firstProject.id)).length, 1);
		assert.equal((await store.listRoutes(secondProject.id))[0].expectedStatus, 204);
	} finally {
		await store.close();
	}
});

test('rejects duplicate routes and a missing project', async () => {
	const store = await openProjectStore(':memory:');
	try {
		const project = await store.addProject({ name: 'Site', baseUrl: 'https://site.example' });
		const route = { path: '/', maxResponseMs: '5000' };
		await store.addRoute(project.id, route);
		await assert.rejects(store.addRoute(project.id, route), /route already exists/i);
		await assert.rejects(store.addRoute(999, route), /Project not found/i);
		assert.equal((await store.listRoutes(project.id)).length, 1);
	} finally {
		await store.close();
	}
});

test('stores only the latest check result for the route in the selected project', async () => {
	const store = await openProjectStore(':memory:');
	try {
		const firstProject = await store.addProject({ name: 'First', baseUrl: 'https://first.example' });
		const secondProject = await store.addProject({ name: 'Second', baseUrl: 'https://second.example' });
		const route = await store.addRoute(firstProject.id, { path: '/', maxResponseMs: '500' });
		const firstResult = {
			outcome: 'wrong_status', httpStatus: 404, responseMs: 20,
			checkedAt: '2026-11-28T12:00:00.000Z', message: 'Expected HTTP 200, received 404.'
		};
		assert.equal(await store.getRoute(secondProject.id, route.id), null);
		assert.equal(await store.saveRouteResult(secondProject.id, route.id, firstResult), null);
		await store.saveRouteResult(firstProject.id, route.id, firstResult);
		assert.equal((await store.listRoutes(firstProject.id))[0].outcome, 'wrong_status');

		const latestResult = {
			outcome: 'pass', httpStatus: 200, responseMs: 10,
			checkedAt: '2026-11-28T12:01:00.000Z', message: 'Expected HTTP 200 received in 10 ms.'
		};
		await store.saveRouteResult(firstProject.id, route.id, latestResult);
		const savedRoute = await store.getRoute(firstProject.id, route.id);
		assert.equal(savedRoute.outcome, 'pass');
		assert.equal(savedRoute.responseMs, 10);
		assert.equal(savedRoute.checkedAt, latestResult.checkedAt);
	} finally {
		await store.close();
	}
});

test('keeps routes after reopening the SQLite file', async () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'project2-routes-'));
	const databasePath = path.join(directory, 'monitor.db');
	let store;
	try {
		store = await openProjectStore(databasePath);
		const project = await store.addProject({ name: 'Saved', baseUrl: 'https://saved.example' });
		const route = await store.addRoute(project.id, { path: '/api/health', maxResponseMs: '750' });
		await store.saveRouteResult(project.id, route.id, {
			outcome: 'pass', httpStatus: 200, responseMs: 25,
			checkedAt: '2026-11-28T12:00:00.000Z', message: 'Expected HTTP 200 received in 25 ms.'
		});
		await store.close();
		store = null;
		store = await openProjectStore(databasePath);
		const routes = await store.listRoutes(project.id);
		assert.equal(routes[0].path, '/api/health');
		assert.equal(routes[0].maxResponseMs, 750);
		assert.equal(routes[0].outcome, 'pass');
	} finally {
		if (store) await store.close();
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

test('adds check storage when opening a database from the earlier project version', async () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'project2-upgrade-'));
	const databasePath = path.join(directory, 'monitor.db');
	const currentSchema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
	const earlierSchema = currentSchema.split('-- Keep only the latest check')[0];
	let store;
	try {
		await new Promise((resolve, reject) => {
			const database = new sqlite3.Database(databasePath);
			database.exec(earlierSchema, (error) => {
				database.close((closeError) => {
					if (error || closeError) reject(error || closeError);
					else resolve();
				});
			});
		});
		store = await openProjectStore(databasePath);
		const project = await store.addProject({ name: 'Existing', baseUrl: 'https://existing.example' });
		const route = await store.addRoute(project.id, { path: '/', maxResponseMs: '1000' });
		await store.saveRouteResult(project.id, route.id, {
			outcome: 'pass', httpStatus: 200, responseMs: 10,
			checkedAt: '2026-11-28T12:00:00.000Z', message: 'Expected HTTP 200 received in 10 ms.'
		});
		assert.equal((await store.getRoute(project.id, route.id)).outcome, 'pass');
	} finally {
		if (store) await store.close();
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

test('deleting a route affects only the selected project and removes its latest check', async () => {
	const store = await openProjectStore(':memory:');
	try {
		const firstProject = await store.addProject({ name: 'First', baseUrl: 'https://first.example' });
		const secondProject = await store.addProject({ name: 'Second', baseUrl: 'https://second.example' });
		const removed = await store.addRoute(firstProject.id, { path: '/health', maxResponseMs: '500' });
		const kept = await store.addRoute(secondProject.id, { path: '/health', maxResponseMs: '500' });
		await store.saveRouteResult(firstProject.id, removed.id, {
			outcome: 'pass', httpStatus: 200, responseMs: 10,
			checkedAt: '2026-11-28T12:00:00.000Z', message: 'Expected HTTP 200 received in 10 ms.'
		});
		assert.equal(await store.deleteRoute(secondProject.id, removed.id), false);
		assert.equal(await store.deleteRoute(firstProject.id, 'invalid'), false);
		assert.equal(await store.deleteRoute(firstProject.id, removed.id), true);
		assert.equal(await store.deleteRoute(firstProject.id, removed.id), false);
		assert.equal(await store.getRoute(firstProject.id, removed.id), null);
		assert.equal((await store.getRoute(secondProject.id, kept.id)).path, '/health');
		const replacement = await store.addRoute(firstProject.id, { path: '/health', maxResponseMs: '500' });
		assert.equal(replacement.outcome, null);
	} finally {
		await store.close();
	}
});
