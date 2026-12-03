import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { rootDir } from './paths.mjs';

const manifest = JSON.parse(
	readFileSync(new URL('./verification-suites.json', import.meta.url), 'utf8')
);
const missing = manifest.localSuites.filter((name) => !existsSync(path.join(rootDir, name)));
if (missing.length)
	throw new Error(`Cannot package an incomplete verification bundle: ${missing.join(', ')}`);
const stage = mkdtempSync(path.join(tmpdir(), 'buywise-verification-'));
const files = manifest.localSuites.map((name) => {
	const source = path.join(rootDir, name);
	const target = path.join(stage, name);
	mkdirSync(path.dirname(target), { recursive: true });
	copyFileSync(source, target);
	return {
		path: name,
		sha256: createHash('sha256').update(readFileSync(source)).digest('hex')
	};
});
const revision = spawnSync('git', ['rev-parse', 'HEAD'], {
	cwd: rootDir,
	encoding: 'utf8'
});
if (revision.status !== 0) throw new Error('Could not identify the repository revision');
const state = spawnSync('git', ['status', '--porcelain'], { cwd: rootDir, encoding: 'utf8' });
if (state.status !== 0) throw new Error('Could not identify the working-tree state');
const migrations = readdirSync(path.join(rootDir, 'backend/migrations'))
	.filter((name) => name.endsWith('.sql'))
	.sort()
	.map((name) => ({
		path: `backend/migrations/${name}`,
		sha256: createHash('sha256')
			.update(readFileSync(path.join(rootDir, 'backend/migrations', name)))
			.digest('hex')
	}));
writeFileSync(
	path.join(stage, 'verification-bundle.json'),
	JSON.stringify(
		{
			schemaVersion: 1,
			repositoryRevision: revision.stdout.trim(),
			workingTreeDirty: Boolean(state.stdout.trim()),
			migrations,
			files
		},
		null,
		2
	) + '\n'
);
const outputDir = path.join(rootDir, 'Docs', 'verification');
mkdirSync(outputDir, { recursive: true });
const output = path.join(outputDir, 'buywise-local-verification.tar.gz');
const archive = spawnSync('tar', ['-czf', output, '-C', stage, '.'], {
	stdio: 'inherit'
});
if (archive.status !== 0) throw new Error('Verification archive creation failed');
const hash = createHash('sha256').update(readFileSync(output)).digest('hex');
writeFileSync(output + '.sha256', `${hash}  ${path.basename(output)}\n`);
console.log(
	`Packaged ${files.length} allowlisted test files. No environment files, credentials or database data are included.`
);
console.log(path.relative(rootDir, output));
console.log(`SHA256: ${hash}`);
