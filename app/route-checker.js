/**
 * Sends a GET request and reports whether its status and response time match a saved route.
 * A request may exceed the desired response time; it is aborted after an additional five seconds.
 *
 * @param {{baseUrl: string}} project Project that owns the route.
 * @param {{path: string, expectedStatus: number, maxResponseMs: number}} route Saved route settings.
 * @param {{fetchImpl?: Function, clock?: {now: Function}, timeoutMs?: number}} options Test overrides.
 * @returns {Promise<{outcome: string, httpStatus: number|null, responseMs: number, checkedAt: string, message: string}>}
 */
async function checkRoute(project, route, options = {}) {
	const fetchImpl = options.fetchImpl || fetch;
	const clock = options.clock || performance;
	const timeoutMs = options.timeoutMs || Math.min(route.maxResponseMs + 5000, 65000);
	const targetUrl = new URL(route.path, project.baseUrl);
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);
	const startTime = clock.now();

	try {
		const response = await fetchImpl(targetUrl, {
			method: 'GET', signal: controller.signal, redirect: 'manual'
		});
		const responseMs = Math.round(clock.now() - startTime);
		if (response.body) response.body.cancel().catch(() => {});
		const checkedAt = new Date().toISOString();

		if (response.status !== route.expectedStatus) {
			return {
				outcome: 'wrong_status', httpStatus: response.status, responseMs, checkedAt,
				message: `Expected HTTP ${route.expectedStatus}, received ${response.status}.`
			};
		}
		if (responseMs > route.maxResponseMs) {
			return {
				outcome: 'slow', httpStatus: response.status, responseMs, checkedAt,
				message: `Response took ${responseMs} ms; limit is ${route.maxResponseMs} ms.`
			};
		}
		return {
			outcome: 'pass', httpStatus: response.status, responseMs, checkedAt,
			message: `Expected HTTP ${response.status} received in ${responseMs} ms.`
		};
	} catch (error) {
		const responseMs = Math.round(clock.now() - startTime);
		const checkedAt = new Date().toISOString();
		if (controller.signal.aborted) {
			return {
				outcome: 'timeout', httpStatus: null, responseMs, checkedAt,
				message: `No response before the ${timeoutMs} ms request timeout.`
			};
		}
		const errorMessage = error instanceof Error ? error.message : 'Request failed.';
		return {
			outcome: 'network_error', httpStatus: null, responseMs, checkedAt,
			message: `Network error: ${errorMessage}`
		};
	} finally {
		clearTimeout(timeout);
	}
}

module.exports = { checkRoute };
