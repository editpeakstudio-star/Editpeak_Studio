/**
 * EditPeak Studio — Firestore Security Rules Static & Policy Test Suite
 *
 * Covers the "Dirty Dozen" attack payloads from security_spec.md and verifies
 * alignment with firebase-blueprint.json and firestore.rules.
 *
 * Note: To run live emulator tests locally after installing @firebase/rules-unit-testing:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */
import fs from 'node:fs';
import path from 'node:path';

interface AssertionResult {
  name: string;
  passed: boolean;
  detail: string;
}

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf-8')
) as {
  entities: Record<string, { required?: string[]; properties: Record<string, { maxLength?: number }> }>;
  firestore: Record<string, unknown>;
};

const results: AssertionResult[] = [];

function check(name: string, condition: boolean, detail: string) {
  results.push({ name, passed: condition, detail });
}

// 1. Default deny catch-all
check(
  'Global default-deny safety net',
  /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/.test(rulesText),
  'Unmatched Firestore paths must deny all reads and writes.'
);

// 2. Rules version 2
check(
  'Rules version is 2',
  rulesText.startsWith("rules_version = '2';"),
  'Must explicitly declare rules_version = 2.'
);

// 3. Verified email gate on admin checks
check(
  'Email spoofing blocked (email_verified == true required)',
  rulesText.includes('request.auth.token.email_verified == true') &&
    rulesText.includes("request.auth.token.email == 'editpeakstudio@gmail.com'") &&
    !rulesText.includes('janusahani1990@gmail.com') &&
    !rulesText.includes('pintukumar.official350@gmail.com'),
  'Bootstrapped admin email check must enforce email_verified == true and authorize only editpeakstudio@gmail.com.'
);

// 4. Every blueprint collection has a match block
for (const collectionPath of Object.keys(blueprint.firestore)) {
  const collectionName = collectionPath.split('/')[1];
  check(
    `Collection /${collectionName} is secured`,
    rulesText.includes(`match /${collectionName}/`),
    `Blueprint collection ${collectionPath} must have an explicit match block.`
  );
}

// 5. Public reads strictly restricted to visible status
for (const col of ['videos', 'projects', 'services', 'siteContent']) {
  const blockMatch = rulesText.match(new RegExp(`match \\/${col}\\/\\{[^}]+\\} \\{[\\s\\S]*?\\n    \\}`));
  const block = blockMatch ? blockMatch[0] : '';
  check(
    `/${col} public get/list restricts to visible`,
    block.includes("existing().status == 'visible' || isAdmin()"),
    `Hidden records in /${col} must never be readable by public visitors.`
  );
  check(
    `/${col} writes require isAdmin()`,
    block.includes('allow create: if isAdmin()') &&
      block.includes('allow update: if isAdmin()') &&
      block.includes('allow delete: if isAdmin()'),
    `Only verified admins may mutate /${col}.`
  );
  check(
    `/${col} enforces ownerId and createdAt immutability`,
    block.includes('incoming().ownerId == existing().ownerId') &&
      block.includes('incoming().createdAt == existing().createdAt') &&
      block.includes('incoming().updatedAt == request.time'),
    `Updates to /${col} must preserve ownerId and createdAt and stamp updatedAt == request.time.`
  );
}

// 6. Shadow field prevention (hasAll + hasOnly)
check(
  'Shadow/ghost fields rejected via hasAll + hasOnly',
  (rulesText.match(/\.keys\(\)\.hasAll\(/g)?.length ?? 0) >= 5 &&
    (rulesText.match(/\.keys\(\)\.hasOnly\(/g)?.length ?? 0) >= 5,
  'Every entity validator must enforce exact required and allowed keys.'
);

// 7. ID poisoning guard
check(
  'Path variable ID hardening applied',
  rulesText.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')") &&
    rulesText.includes('id.size() <= 128'),
  'All document IDs must satisfy strict regex and length caps.'
);

// 8. Privilege escalation protection on /admins
const adminsBlockMatch = rulesText.match(/match \/admins\/\{adminUid\} \{[\s\S]*?\n    \}/);
const adminsBlock = adminsBlockMatch ? adminsBlockMatch[0] : '';
check(
  '/admins writes restricted strictly to bootstrapped verified admin',
  adminsBlock.includes('allow create: if isBootstrappedAdminEmail()') &&
    adminsBlock.includes('allow update: if isBootstrappedAdminEmail()') &&
    adminsBlock.includes('allow delete: if isBootstrappedAdminEmail()') &&
    adminsBlock.includes('allow list: if isAdmin()'),
  'Attackers cannot self-assign admin documents or list all admins.'
);

// 9. URL XSS protection (http/https only)
check(
  'HTTP/HTTPS URL regex blocks javascript:/data: schemes',
  rulesText.includes("url.matches('^https?://.+')"),
  'Video, thumbnail, and social URLs must enforce http:// or https://.'
);

// 10. No request.resource or incoming() inside allow delete
check(
  'No incoming() inside allow delete',
  !/allow delete:.*incoming\(/.test(rulesText),
  'allow delete must never reference request.resource/incoming().'
);

const failed = results.filter((r) => !r.passed);
for (const r of results) {
  console.log(`${r.passed ? 'PASS' : 'FAIL'}: ${r.name} — ${r.detail}`);
}

if (failed.length > 0) {
  console.error(`\n${failed.length} security assertion(s) failed.`);
  process.exit(1);
}

console.log(`\nAll ${results.length} Firestore security rule assertions passed.`);
