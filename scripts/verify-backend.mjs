import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { backendDir, rootDir } from './paths.mjs';

const args = process.argv.slice(2);
const baseline = args.includes('--baseline');
const reportIndex = args.indexOf('--report');
const allowed = new Set(['--baseline', '--report']);
for (let i = 0; i < args.length; i++) {
	if (!allowed.has(args[i])) throw new Error(`Unknown option: ${args[i]}`);
	if (args[i] === '--report') {
		if (!args[i + 1]) throw new Error('--report requires a file path');
		i++;
	}
}
const manifest = JSON.parse(
	readFileSync(new URL('./verification-suites.json', import.meta.url), 'utf8')
);
const reportPath = path.resolve(
	rootDir,
	reportIndex < 0 ? 'Docs/verification/backend-results.json' : args[reportIndex + 1]
);
const missingMigrations = manifest.requiredMigrations.filter(
	(name) => !existsSync(path.join(backendDir, 'migrations', name))
);
const missingEnvironment = manifest.databaseEnvironment.filter((name) => !process.env[name]);
const missingLocalSuites = manifest.localSuites.filter(
	(name) => !existsSync(path.join(rootDir, name))
);
const missingBackendSuites = missingLocalSuites.filter((name) => name.startsWith('backend/'));
const summary = {
	schemaVersion: 1,
	startedAt: new Date().toISOString(),
	scope: baseline ? 'available-backend-baseline' : 'extended-backend',
	status: 'failed',
	missingMigrations,
	missingEnvironment,
	missingLocalSuites,
	passed: [],
	failed: [],
	skipped: [],
	optionalLiveSkipped: [],
	missingRequiredTests: [],
	packageFailures: [],
	goExitCode: null
};

function save() {
	summary.completedAt = new Date().toISOString();
	mkdirSync(path.dirname(reportPath), { recursive: true });
	writeFileSync(reportPath, JSON.stringify(summary, null, 2) + '\n');
}

if (
	missingMigrations.length ||
	missingEnvironment.length ||
	(!baseline && missingBackendSuites.length)
) {
	save();
	console.error('Backend verification did not run. Required inputs are missing.');
	for (const [label, values] of [
		['Migrations', missingMigrations],
		['Environment variable names', missingEnvironment],
		['Local backend suites', baseline ? [] : missingBackendSuites]
	]) {
		if (values.length) console.error(`${label}: ${values.join(', ')}`);
	}
	process.exit(1);
}

console.log(`Running ${summary.scope}; live provider calls are disabled.`);
if (missingLocalSuites.length)
	console.log(
		`${missingLocalSuites.length} local suites are absent. This is not a complete release verification.`
	);
const seen = new Set();
const child = spawn('go', ['test', '-json', '-count=1', '-p', '1', '-timeout', '5m', './...'], {
	cwd: backendDir,
	env: { ...process.env, BUYWISE_LIVE_SERPAPI_KEY: '' },
	stdio: ['ignore', 'pipe', 'pipe']
});
const completion = new Promise((resolve) => {
	child.on('error', () => resolve(1));
	child.on('close', (code) => resolve(code ?? 1));
});
let stderr = '';
child.stderr.on('data', (data) => {
	stderr += data;
});
for await (const line of createInterface({
	input: child.stdout,
	crlfDelay: Infinity
})) {
	let event;
	try {
		event = JSON.parse(line);
	} catch {
		summary.packageFailures.push('Invalid go test JSON output');
		continue;
	}
	if (!event.Test) {
		if (event.Action === 'fail') summary.packageFailures.push(event.Package);
		continue;
	}
	const name = `${event.Package}/${event.Test}`;
	if (event.Action === 'pass') {
		summary.passed.push(name);
		seen.add(event.Test);
	}
	if (event.Action === 'fail') summary.failed.push(name);
	if (event.Action === 'skip') {
		const target = manifest.optionalLiveTests.includes(event.Test)
			? summary.optionalLiveSkipped
			: summary.skipped;
		target.push(name);
	}
}
summary.goExitCode = await completion;
const required = baseline
	? manifest.requiredBackendTests.filter((name) =>
			['TestIdentityIsolation', 'TestSerpAPISharedBudget'].includes(name)
		)
	: manifest.requiredBackendTests;
summary.missingRequiredTests = required.filter((name) => !seen.has(name));
summary.status =
	summary.goExitCode === 0 &&
	!summary.failed.length &&
	!summary.skipped.length &&
	!summary.missingRequiredTests.length &&
	!summary.packageFailures.length
		? 'passed'
		: 'failed';
summary.hasCompilerErrors = Boolean(stderr.trim());
save();
console.log(
	`${summary.status.toUpperCase()}: ${summary.passed.length} passed; ${summary.failed.length} failed; ${summary.skipped.length} unexpected skips; ${summary.optionalLiveSkipped.length} optional live skips.`
);
if (summary.missingRequiredTests.length)
	console.error(`Required tests did not pass: ${summary.missingRequiredTests.join(', ')}`);
if (summary.skipped.length) console.error(`Unexpected skips: ${summary.skipped.join(', ')}`);
if (summary.failed.length) console.error(`Failed tests: ${summary.failed.join(', ')}`);
if (summary.packageFailures.length)
	console.error(`Failed packages: ${summary.packageFailures.join(', ')}`);
if (stderr.trim())
	console.error(
		'Go emitted diagnostics. Run go test directly against the same disposable database to inspect them.'
	);
process.exitCode = summary.status === 'passed' ? 0 : 1;
