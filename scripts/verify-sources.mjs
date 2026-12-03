import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { rootDir } from './paths.mjs';

const manifest = JSON.parse(
	readFileSync(new URL('./verification-suites.json', import.meta.url), 'utf8')
);
const migrations = readdirSync(path.join(rootDir, 'backend/migrations'))
	.filter((name) => name.endsWith('.sql'))
	.sort();
if (migrations.length < manifest.minimumMigrationCount)
	throw new Error(
		`Expected at least ${manifest.minimumMigrationCount} migrations, found ${migrations.length}`
	);
for (const [index, name] of migrations.entries()) {
	const match = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(name);
	if (!match || Number(match[1]) !== index + 1)
		throw new Error(`Missing, duplicate or invalid migration sequence at ${name}`);
}
for (const name of manifest.requiredMigrations) {
	if (!migrations.includes(name)) throw new Error(`Required migration is absent: ${name}`);
}
const paths = migrations.map((name) => `backend/migrations/${name}`);
const ignored = spawnSync('git', ['check-ignore', '--stdin'], {
	cwd: rootDir,
	input: paths.join('\n') + '\n',
	encoding: 'utf8'
});
if (ignored.error || ![0, 1].includes(ignored.status))
	throw new Error('Could not verify migration Git-ignore rules');
if (ignored.stdout.trim())
	throw new Error(`Required migrations are ignored: ${ignored.stdout.trim()}`);
const pending = spawnSync(
	'git',
	['ls-files', '--others', '--exclude-standard', '--', 'backend/migrations'],
	{ cwd: rootDir, encoding: 'utf8' }
);
if (pending.error || pending.status !== 0)
	throw new Error('Could not inspect migration release inputs');
console.log(
	`PASS: ${migrations.length} sequential migrations are present and eligible for release.`
);
const untracked = pending.stdout.trim().split(/\r?\n/).filter(Boolean);
if (untracked.length)
	console.log(
		`${untracked.length} migration files are untracked; include them in the eventual commit.`
	);
