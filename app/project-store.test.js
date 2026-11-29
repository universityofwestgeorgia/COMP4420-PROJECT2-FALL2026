const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openProjectStore } = require('./project-store');

test('saves and lists projects in creation order', async () => {
	const store = await openProjectStore(':memory:');
	try {
		const first = await store.addProject({ name: 'First', baseUrl: 'https://first.example' });
		const second = await store.addProject({ name: 'Second', baseUrl: 'https://second.example' });
		assert.equal(first.baseUrl, 'https://first.example');
		assert.equal((await store.getProject(first.id)).name, 'First');
		assert.deepEqual((await store.listProjects()).map((project) => project.id), [second.id, first.id]);
		assert.equal(await store.getProject(999), null);
	} finally {
		await store.close();
	}
});

test('rejects a duplicate project URL', async () => {
	const store = await openProjectStore(':memory:');
	try {
		await store.addProject({ name: 'First', baseUrl: 'https://example.com' });
		await assert.rejects(
			store.addProject({ name: 'Second', baseUrl: 'https://EXAMPLE.com/' }),
			/already exists/i
		);
		assert.equal((await store.listProjects()).length, 1);
	} finally {
		await store.close();
	}
});

test('keeps projects after the database is reopened', async () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'project2-store-'));
	const databasePath = path.join(directory, 'monitor.db');
	let store;
	try {
		store = await openProjectStore(databasePath);
		await store.addProject({ name: 'Saved site', baseUrl: 'https://saved.example' });
		await store.close();
		store = null;
		store = await openProjectStore(databasePath);
		assert.equal((await store.listProjects())[0].name, 'Saved site');
	} finally {
		if (store) await store.close();
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

test('deleting a project removes its routes and checks after reopening the database', async () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'project2-delete-'));
	const databasePath = path.join(directory, 'monitor.db');
	let store;
	try {
		store = await openProjectStore(databasePath);
		const removed = await store.addProject({ name: 'Removed', baseUrl: 'https://removed.example' });
		const kept = await store.addProject({ name: 'Kept', baseUrl: 'https://kept.example' });
		const route = await store.addRoute(removed.id, { path: '/health', maxResponseMs: '500' });
		await store.saveRouteResult(removed.id, route.id, {
			outcome: 'pass', httpStatus: 200, responseMs: 20,
			checkedAt: '2026-11-28T12:00:00.000Z', message: 'Expected HTTP 200 received in 20 ms.'
		});
		assert.equal(await store.deleteProject('invalid'), false);
		assert.equal(await store.deleteProject(removed.id), true);
		assert.equal(await store.deleteProject(removed.id), false);
		assert.equal(await store.getProject(kept.id) !== null, true);
		await store.close();
		store = await openProjectStore(databasePath);
		assert.equal(await store.getProject(removed.id), null);
		assert.deepEqual(await store.listRoutes(removed.id), []);
		assert.equal(await store.getProject(kept.id) !== null, true);
		const newProject = await store.addProject({ name: 'Reused', baseUrl: 'https://removed.example' });
		assert.equal(newProject.baseUrl, removed.baseUrl);
	} finally {
		if (store) await store.close();
		fs.rmSync(directory, { recursive: true, force: true });
	}
});
