// Bumps the version from the Conventional Commits since the last `vX.Y.Z` tag, builds,
// then commits package.json and tags the release. The bump is rolled back if the build fails.
//   breaking change (`type!:` or `BREAKING CHANGE:` footer) -> major
//   feat -> minor
//   fix, perf -> patch
//   anything else -> no bump, the build keeps the current version
// --set-version=X.Y.Z skips the commit analysis and releases that exact version.
// Usage: node scripts/build.js [--dry-run] [--set-version=X.Y.Z]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const PKG_PATH = 'package.json';
const BUMPS = ['none', 'patch', 'minor', 'major'];
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const dryRun = process.argv.includes('--dry-run');
const forcedVersion = process.argv
	.find((arg) => arg.startsWith('--set-version='))
	?.slice('--set-version='.length);

if (forcedVersion !== undefined && !SEMVER.test(forcedVersion)) {
	console.error(`--set-version expects X.Y.Z (or X.Y.Z-pre), got "${forcedVersion}".`);
	process.exit(1);
}

const git = (...args) =>
	execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const lastTag = () => {
	try {
		return git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*');
	} catch {
		return null;
	}
};

const bumpOf = (message) => {
	const [header] = message.split('\n');
	const match = /^(\w+)(?:\([^)]*\))?(!)?: /.exec(header);
	if (!match) {
		return 'none';
	}
	const [, type, bang] = match;
	if (bang || /^BREAKING[ -]CHANGE: /m.test(message)) {
		return 'major';
	}
	if (type === 'feat') {
		return 'minor';
	}
	if (type === 'fix' || type === 'perf') {
		return 'patch';
	}
	return 'none';
};

const nextVersion = (version, bump) => {
	const [major, minor, patch] = version.split('.').map(Number);
	if (bump === 'major') {
		return `${major + 1}.0.0`;
	}
	if (bump === 'minor') {
		return `${major}.${minor + 1}.0`;
	}
	return `${major}.${minor}.${patch + 1}`;
};

const tag = lastTag();
const messages = git('log', '--format=%B%x1e', tag ? `${tag}..HEAD` : 'HEAD')
	.split('\x1e')
	.map((message) => message.trim())
	.filter(Boolean);
const pkgSource = readFileSync(PKG_PATH, 'utf8');
const pkg = JSON.parse(pkgSource);
const current = pkg.version;

let version;
if (forcedVersion !== undefined) {
	version = forcedVersion;
	console.log(`Forced version: ${current} -> ${version}`);
} else {
	const bump = messages
		.map(bumpOf)
		.reduce((a, b) => (BUMPS.indexOf(b) > BUMPS.indexOf(a) ? b : a), 'none');
	version = bump === 'none' ? current : nextVersion(current, bump);
	console.log(
		`${messages.length} commit(s) since ${tag ?? 'the first commit'} -> ${bump} bump: ${current} -> ${version}`,
	);
}
const release = version !== current;

if (release && git('tag', '--list', `v${version}`)) {
	console.error(`Tag v${version} already exists.`);
	process.exit(1);
}
if (dryRun) {
	process.exit(0);
}

if (release) {
	try {
		git('diff', '--quiet', 'HEAD', '--', PKG_PATH);
	} catch {
		console.error(`${PKG_PATH} has uncommitted changes, commit them before building.`);
		process.exit(1);
	}
	writeFileSync(PKG_PATH, JSON.stringify({ ...pkg, version }, null, '\t') + '\n');
}

const { status } = spawnSync('pnpm', ['exec', 'vite', 'build'], { stdio: 'inherit' });
if (status !== 0) {
	writeFileSync(PKG_PATH, pkgSource);
	process.exit(status ?? 1);
}

if (release) {
	git('commit', '--no-verify', '-m', `chore(release): v${version}`, '--', PKG_PATH);
	git('tag', '-a', `v${version}`, '-m', `v${version}`);
	console.log(`Released v${version}, push it with: git push --follow-tags`);
}
