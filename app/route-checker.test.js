const test = require('node:test');
const assert = require('node:assert/strict');
const { checkRoute } = require('./route-checker');

const project = { baseUrl: 'https://example.com' };
const route = { path: '/health', expectedStatus: 200, maxResponseMs: 50 };

/** Supplies predictable elapsed times without waiting for a remote server. */
function clockAt(elapsedMs) {
	let called = false;
	return { now: () => {
		if (!called) {
			called = true;
			return 0;
		}
		return elapsedMs;
	} };
}

test('passes a GET request with the expected status within the time limit', async () => {
	let requestedUrl;
	const result = await checkRoute(project, route, {
		clock: clockAt(20),
		fetchImpl: async (url, options) => {
			requestedUrl = url.href;
			assert.equal(options.method, 'GET');
			assert.equal(options.redirect, 'manual');
			return { status: 200 };
		}
	});
	assert.equal(requestedUrl, 'https://example.com/health');
	assert.equal(result.outcome, 'pass');
	assert.equal(result.httpStatus, 200);
	assert.equal(result.responseMs, 20);
	assert.ok(!Number.isNaN(Date.parse(result.checkedAt)));
});

test('reports an unexpected HTTP status', async () => {
	const result = await checkRoute(project, route, {
		clock: clockAt(10), fetchImpl: async () => ({ status: 404 })
	});
	assert.equal(result.outcome, 'wrong_status');
	assert.equal(result.httpStatus, 404);
	assert.match(result.message, /Expected HTTP 200, received 404/);
});

test('reports a response that exceeds the configured time', async () => {
	const result = await checkRoute(project, route, {
		clock: clockAt(75), fetchImpl: async () => ({ status: 200 })
	});
	assert.equal(result.outcome, 'slow');
	assert.equal(result.responseMs, 75);
});

test('reports request timeouts separately from network errors', async () => {
	const timedOut = await checkRoute(project, route, {
		timeoutMs: 10,
		fetchImpl: async (url, options) => new Promise((resolve, reject) => {
			options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
		})
	});
	assert.equal(timedOut.outcome, 'timeout');
	assert.equal(timedOut.httpStatus, null);

	const networkError = await checkRoute(project, route, {
		clock: clockAt(4), fetchImpl: async () => { throw new Error('Connection refused'); }
	});
	assert.equal(networkError.outcome, 'network_error');
	assert.match(networkError.message, /Connection refused/);
});
