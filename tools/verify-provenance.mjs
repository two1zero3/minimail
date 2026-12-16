import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Optional override exists only so the absent-checkout note can be tested.
const WEBSITE = process.env.MINIMAIL_WEBSITE_PATH
	? resolve(process.env.MINIMAIL_WEBSITE_PATH)
	: resolve(REPO, '..', 'WEBSITE');
const RECORDED_HEAD = 'fefc7870c4265b9749e0c3532b83911c6b45e62e';

/** Every entry here is a byte-for-byte copy recorded in PROVENANCE.md. */
const COPIES = [
	['src/lib/design/tokens.css', 'packages/shared/src/design/tokens.css'],
	...['Badge', 'Button', 'EmptyState', 'Field', 'Input', 'Notice', 'PageHeader', 'Panel', 'Table', 'Textarea'].map(
		(name) => [`src/lib/components/ui/${name}.svelte`, `apps/admin/src/lib/components/ui/${name}.svelte`]
	),
	['src/lib/components/ui/control.ts', 'apps/admin/src/lib/components/ui/control.ts']
];

if (!existsSync(WEBSITE)) {
	console.log(
		`NOTE WEBSITE_ABSENT: sibling checkout ${WEBSITE} does not exist — ` +
			'byte-for-byte provenance comparison was NOT performed (this is a named note, not a pass).'
	);
	process.exit(0);
}

let actualHead = null;
try {
	actualHead = execFileSync('git', ['-C', WEBSITE, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
	console.log('NOTE WEBSITE_HEAD_UNKNOWN: could not read the sibling checkout HEAD.');
}
if (actualHead && actualHead !== RECORDED_HEAD) {
	console.log(
		`NOTE WEBSITE_HEAD_MOVED: sibling HEAD ${actualHead} differs from recorded ${RECORDED_HEAD}; ` +
			'comparing bytes against the current working tree anyway.'
	);
}

const drift = [];
for (const [local, source] of COPIES) {
	const localPath = join(REPO, local);
	const sourcePath = join(WEBSITE, source);
	if (!existsSync(localPath)) {
		drift.push(`${local}: local copy missing`);
		continue;
	}
	if (!existsSync(sourcePath)) {
		drift.push(`${local}: source ${source} missing in sibling checkout`);
		continue;
	}
	if (!readFileSync(localPath).equals(readFileSync(sourcePath))) {
		drift.push(`${local} differs from WEBSITE:${source}`);
	}
}

if (drift.length) {
	for (const line of drift) console.error(`DRIFT ${line}`);
	console.error(`FAILED provenance: ${drift.length} of ${COPIES.length} vendored copies drifted.`);
	process.exit(1);
}
console.log(`OK provenance: ${COPIES.length} vendored copies match WEBSITE byte-for-byte (${actualHead ?? 'HEAD unknown'}).`);
