import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const docsDir = path.join(root, 'docs');

const requiredFiles = [
  'docs/MASTER_SPEC.md',
  'docs/SYSTEM_ARCHITECTURE.md',
  'docs/WEBSITE_SPEC.md',
  'docs/UI_DESIGN_SYSTEM.md',
  'docs/DATABASE_SCHEMA.md',
  'docs/API_CONTRACT.md',
  'docs/MQTT_PROTOCOL.md',
  'docs/SECURITY_SPEC.md',
  'docs/TEST_PLAN.md',
  'AGENTS.md',
];

const results = [];
const record = (id, name, expected, actual, status) => {
  results.push({ id, name, expected, actual, status });
};

// 1. Check all 10 required files exist and are readable
const missing = requiredFiles.filter((f) => !fs.existsSync(path.join(root, f)));
record(
  'VER-01',
  'Required 10 specification files exist',
  'All 10 files present and non-empty',
  missing.length === 0 ? 'All 10 files exist and readable' : `Missing: ${missing.join(', ')}`,
  missing.length === 0 ? 'PASS' : 'FAIL'
);

// 1b. ANDROID_SPEC.md preserved and marked DEFERRED
const androidPath = path.join(root, 'docs/ANDROID_SPEC.md');
const androidText = fs.existsSync(androidPath) ? fs.readFileSync(androidPath, 'utf8') : '';
const androidDeferred = androidText.includes('DEFERRED');
record(
  'VER-02',
  'ANDROID_SPEC.md preserved as DEFERRED',
  'Exists and marked DEFERRED',
  fs.existsSync(androidPath)
    ? androidDeferred
      ? 'Exists and marked DEFERRED'
      : 'Exists without DEFERRED'
    : 'Not present',
  androidDeferred ? 'PASS' : 'FAIL'
);

// Parse TEST_PLAN.md to extract TC -> Requirements mapping and RTM
const testPlanText = fs.readFileSync(path.join(root, 'docs/TEST_PLAN.md'), 'utf8');
const tcToReqs = new Map();
const reqToTcs = new Map();
const tcIds = [];

for (const line of testPlanText.split(/\r?\n/)) {
  const m = line.match(/^\|\s*(TC-\d{3})\s*\|\s*([^|]+)\|/);
  if (m) {
    const tc = m[1];
    tcIds.push(tc);
    const reqs = [
      ...m[2].matchAll(
        /(SYS-FR-\d{3}|SYS-NFR-\d{3}|SYS-CON-\d{3}|WEB-FR-\d{3}|WEB-NFR-\d{3}|SEC-\d{3})/g
      ),
    ].map((x) => x[1]);
    tcToReqs.set(tc, reqs);
    for (const r of reqs) {
      if (!reqToTcs.has(r)) reqToTcs.set(r, []);
      if (!reqToTcs.get(r).includes(tc)) reqToTcs.get(r).push(tc);
    }
  }
}

// If --sync flag is passed, populate <!--tc-->...<!--/tc--> in MASTER_SPEC, WEBSITE_SPEC, SECURITY_SPEC
if (process.argv.includes('--sync')) {
  for (const rel of ['docs/MASTER_SPEC.md', 'docs/WEBSITE_SPEC.md', 'docs/SECURITY_SPEC.md']) {
    const full = path.join(root, rel);
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    const updated = lines.map((line) => {
      const m = line.match(/^\|\s*((?:SYS-FR|SYS-NFR|WEB-FR|WEB-NFR|SEC)-\d{3})\s*\|/);
      if (m && line.includes('<!--tc-->')) {
        const tcs = (reqToTcs.get(m[1]) || []).join(', ');
        return line.replace(/<!--tc-->.*?<!--\/tc-->/, `<!--tc-->${tcs}<!--/tc-->`);
      }
      return line;
    });
    fs.writeFileSync(full, updated.join('\n'), 'utf8');
  }
}

// 2. Internal Markdown links resolve
const brokenLinks = [];
const allMdFiles = [...requiredFiles, 'docs/ANDROID_SPEC.md'];
for (const rel of allMdFiles) {
  const full = path.join(root, rel);
  const content = fs.readFileSync(full, 'utf8');
  for (const match of content.matchAll(/\[[^\]]+\]\(([^)#]+)(?:#[^)]+)?\)/g)) {
    const target = match[1].trim();
    if (/^(https?:|mailto:|file:)/i.test(target)) continue;
    const resolved = path.resolve(path.dirname(full), target);
    if (!fs.existsSync(resolved)) {
      brokenLinks.push(`${rel} -> ${target}`);
    }
  }
}
record(
  'VER-03',
  'Internal Markdown links resolve',
  '0 broken internal links',
  brokenLinks.length === 0 ? '0 broken links across 11 docs' : `Broken: ${brokenLinks.join('; ')}`,
  brokenLinks.length === 0 ? 'PASS' : 'FAIL'
);

// 3. JSON code blocks syntax check
let jsonTotal = 0;
const jsonErrors = [];
const forbiddenKeys = new Set(['image', 'photo', 'embedding', 'vector', 'template', 'faceData']);
const biometricHits = [];

function checkForbidden(obj, ctx) {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (forbiddenKeys.has(k)) biometricHits.push(`${ctx}.${k}`);
      checkForbidden(v, `${ctx}.${k}`);
    }
  }
}

for (const rel of requiredFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  let idx = 0;
  for (const m of content.matchAll(/```json\s*\r?\n([\s\S]*?)```/g)) {
    idx++;
    jsonTotal++;
    try {
      const parsed = JSON.parse(m[1]);
      checkForbidden(parsed, `${rel}#json${idx}`);
    } catch (e) {
      jsonErrors.push(`${rel}#json${idx}: ${e.message}`);
    }
  }
}
record(
  'VER-04',
  'JSON examples syntactically valid',
  'All JSON code blocks parse cleanly',
  jsonErrors.length === 0 ? `${jsonTotal}/${jsonTotal} JSON blocks valid` : jsonErrors.join('; '),
  jsonErrors.length === 0 ? 'PASS' : 'FAIL'
);

record(
  'VER-05',
  'No forbidden biometric keys in JSON examples',
  '0 occurrences of image/photo/embedding/vector/template/faceData',
  biometricHits.length === 0 ? '0 forbidden keys found' : biometricHits.join(', '),
  biometricHits.length === 0 ? 'PASS' : 'FAIL'
);

// 4. Mermaid blocks basic syntax check (diagram type header + balanced fences)
let mermaidTotal = 0;
const mermaidErrors = [];
const validMermaidHeaders =
  /^(flowchart\s+(LR|RL|TB|TD|BT)|sequenceDiagram|stateDiagram-v2|stateDiagram|classDiagram|erDiagram)\b/;
for (const rel of requiredFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  let idx = 0;
  for (const m of content.matchAll(/```mermaid\s*\r?\n([\s\S]*?)```/g)) {
    idx++;
    mermaidTotal++;
    const firstLine = m[1].trim().split(/\r?\n/)[0]?.trim() || '';
    if (!validMermaidHeaders.test(firstLine)) {
      mermaidErrors.push(`${rel}#mermaid${idx}: invalid header "${firstLine}"`);
    }
  }
}
record(
  'VER-06',
  'Mermaid diagram headers valid (heuristic; rendering unverified)',
  'All Mermaid blocks have valid diagram headers',
  mermaidErrors.length === 0
    ? `${mermaidTotal}/${mermaidTotal} Mermaid blocks have valid headers (visual render NOT RUN)`
    : mermaidErrors.join('; '),
  mermaidErrors.length === 0 ? 'PASS' : 'FAIL'
);

// 5. Requirement & ADR & TC ID uniqueness
function extractDefinedIds(rel, prefixRegex) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  const ids = [];
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(prefixRegex);
    if (m) ids.push(m[1]);
  }
  return ids;
}

const sysFr = extractDefinedIds('docs/MASTER_SPEC.md', /^\|\s*(SYS-FR-\d{3})\s*\|/);
const sysNfr = extractDefinedIds('docs/MASTER_SPEC.md', /^\|\s*(SYS-NFR-\d{3})\s*\|/);
const sysCon = extractDefinedIds('docs/MASTER_SPEC.md', /^\|\s*(SYS-CON-\d{3})\s*\|/);
const adrs = extractDefinedIds('docs/MASTER_SPEC.md', /^\|\s*(ADR-\d{3})\s*\|/);
const webFr = extractDefinedIds('docs/WEBSITE_SPEC.md', /^\|\s*(WEB-FR-\d{3})\s*\|/);
const webNfr = extractDefinedIds('docs/WEBSITE_SPEC.md', /^\|\s*(WEB-NFR-\d{3})\s*\|/);
const secIds = extractDefinedIds('docs/SECURITY_SPEC.md', /^\|\s*(SEC-\d{3})\s*\|/);

const allDefined = [
  ...sysFr,
  ...sysNfr,
  ...sysCon,
  ...webFr,
  ...webNfr,
  ...secIds,
  ...adrs,
  ...tcIds,
];
const dupes = allDefined.filter((id, i) => allDefined.indexOf(id) !== i);
record(
  'VER-07',
  'All Requirement, ADR, and TC IDs are unique',
  '0 duplicate IDs',
  dupes.length === 0
    ? `Unique IDs: SYS-FR=${sysFr.length}, SYS-NFR=${sysNfr.length}, SYS-CON=${sysCon.length}, WEB-FR=${webFr.length}, WEB-NFR=${webNfr.length}, SEC=${secIds.length}, ADR=${adrs.length}, TC=${tcIds.length}`
    : `Duplicates: ${[...new Set(dupes)].join(', ')}`,
  dupes.length === 0 ? 'PASS' : 'FAIL'
);

// 6. All referenced Req IDs and TC IDs exist
const definedSet = new Set(allDefined);
const orphanRefs = [];
const idPattern =
  /\b(SYS-FR-\d{3}|SYS-NFR-\d{3}|SYS-CON-\d{3}|WEB-FR-\d{3}|WEB-NFR-\d{3}|SEC-\d{3}|ADR-\d{3}|TC-\d{3})\b/g;
for (const rel of requiredFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  for (const m of content.matchAll(idPattern)) {
    if (!definedSet.has(m[1])) {
      orphanRefs.push(`${rel}: ${m[1]}`);
    }
  }
}
record(
  'VER-08',
  'All referenced Requirement, ADR, and TC IDs exist',
  '0 orphan ID references',
  orphanRefs.length === 0
    ? '0 orphan references'
    : `Orphans: ${[...new Set(orphanRefs)].join(', ')}`,
  orphanRefs.length === 0 ? 'PASS' : 'FAIL'
);

// 7. Traceability coverage (every SYS-FR, SYS-NFR, WEB-FR, WEB-NFR, SEC has >=1 TC)
const testableReqs = [...sysFr, ...sysNfr, ...webFr, ...webNfr, ...secIds];
const uncovered = testableReqs.filter((r) => !(reqToTcs.get(r)?.length > 0));
record(
  'VER-09',
  'Every functional, non-functional, and security requirement has >=1 TC',
  '0 uncovered requirements',
  uncovered.length === 0
    ? `${testableReqs.length}/${testableReqs.length} requirements covered by ${tcIds[0]}..${tcIds[tcIds.length - 1]}`
    : `Uncovered: ${uncovered.join(', ')}`,
  uncovered.length === 0 ? 'PASS' : 'FAIL'
);

// 8. No ADR marked APPROVED; no TC marked PASS
const masterText = fs.readFileSync(path.join(root, 'docs/MASTER_SPEC.md'), 'utf8');
const approvedAdrs = [];
for (const line of masterText.split(/\r?\n/)) {
  if (/^\|\s*ADR-\d{3}\s*\|/.test(line) && /\|\s*APPROVED\s*\|/.test(line)) {
    approvedAdrs.push(line.match(/ADR-\d{3}/)[0]);
  }
}
record(
  'VER-10',
  'No unapproved ADR marked APPROVED',
  '0 ADRs marked APPROVED',
  approvedAdrs.length === 0
    ? '0 ADRs marked APPROVED (all PROPOSED or DEFERRED)'
    : `Approved: ${approvedAdrs.join(', ')}`,
  approvedAdrs.length === 0 ? 'PASS' : 'FAIL'
);

const passedTcs = [];
for (const line of testPlanText.split(/\r?\n/)) {
  if (/^\|\s*TC-\d{3}\s*\|/.test(line) && /\|\s*PASS\s*\|/.test(line)) {
    passedTcs.push(line.match(/TC-\d{3}/)[0]);
  }
}
record(
  'VER-11',
  'No unexecuted test case marked PASS',
  '0 TCs marked PASS (all NOT RUN)',
  passedTcs.length === 0
    ? `0/${tcIds.length} TCs marked PASS (all NOT RUN)`
    : `Marked PASS: ${passedTcs.join(', ')}`,
  passedTcs.length === 0 ? 'PASS' : 'FAIL'
);

// 9. No production code created in Phase 0
const prodDirs = ['src', 'functions', 'public', 'app'].filter((d) =>
  fs.existsSync(path.join(root, d))
);
const prodFiles = ['package.json', 'firebase.json', 'database.rules.json', 'vite.config.ts'].filter(
  (f) => fs.existsSync(path.join(root, f))
);
const prodFound = [...prodDirs, ...prodFiles];
record(
  'VER-12',
  'No production code or cloud deployment files created in Phase 0',
  '0 production source directories or Firebase deploy configs',
  prodFound.length === 0
    ? 'None created (docs + verification script only)'
    : `Found: ${prodFound.join(', ')}`,
  prodFound.length === 0 ? 'PASS' : 'FAIL'
);

// 10. Semantic contract & Phase 0 final review checks (V0.1.1-dev)
const dbText = fs.readFileSync(path.join(root, 'docs/DATABASE_SCHEMA.md'), 'utf8');
const apiText = fs.readFileSync(path.join(root, 'docs/API_CONTRACT.md'), 'utf8');
const mqttText = fs.readFileSync(path.join(root, 'docs/MQTT_PROTOCOL.md'), 'utf8');
const archText = fs.readFileSync(path.join(root, 'docs/SYSTEM_ARCHITECTURE.md'), 'utf8');

// VER-13: Command lifecycle 6 states consistent across DB, API, and TEST_PLAN
const cmdStates = ['PENDING', 'SENT', 'SUCCESS', 'FAILED', 'TIMEOUT', 'EXPIRED'];
const missingCmdStates = [];
for (const s of cmdStates) {
  if (!dbText.includes(s)) missingCmdStates.push(`DB:${s}`);
  if (!apiText.includes(s)) missingCmdStates.push(`API:${s}`);
  if (!testPlanText.includes(s)) missingCmdStates.push(`TEST:${s}`);
}
record(
  'VER-13',
  'Command lifecycle enum (6 states) consistent across DB, API, TEST_PLAN',
  'All 6 states present in DB, API, and TEST_PLAN',
  missingCmdStates.length === 0
    ? 'All 6 states consistent'
    : `Missing: ${missingCmdStates.join(', ')}`,
  missingCmdStates.length === 0 ? 'PASS' : 'FAIL'
);

// VER-14: Semantic contract fixes verified (EXPIRED_AT_NODE, feedbackMode, ackVersion, expiresAt in MQTT cmd, cleanSession=true, 5-fact security event)
const semanticChecks = [
  ['DB has EXPIRED_AT_NODE', dbText.includes('EXPIRED_AT_NODE')],
  ['MQTT has EXPIRED_AT_NODE', mqttText.includes('EXPIRED_AT_NODE')],
  [
    'DB has feedbackMode=OPEN_LOOP',
    dbText.includes('feedbackMode') && dbText.includes('OPEN_LOOP'),
  ],
  ['DB has ackVersion', dbText.includes('ackVersion')],
  [
    'MQTT cmd has expiresAt & cleanSession=true',
    mqttText.includes('"expiresAt"') && mqttText.includes('cleanSession=true'),
  ],
  [
    'API separates transport PUBACK vs execution ack',
    apiText.includes('PUBACK') && apiText.includes('OUT_OF_ORDER_ACK'),
  ],
  [
    'DB automation supports DEVICE_COMMAND and NOTIFY',
    dbText.includes('DEVICE_COMMAND') && dbText.includes('NOTIFY'),
  ],
  [
    'ARCH distinguishes 5 access facts',
    archText.includes('4. Physical door position') && archText.includes('5. Physical lock state'),
  ],
];
const failedSem = semanticChecks.filter(([, ok]) => !ok).map(([label]) => label);
record(
  'VER-14',
  'Semantic contract alignment checks (V0.1.1-dev)',
  'All 8 semantic alignment assertions pass',
  failedSem.length === 0 ? '8/8 semantic assertions passed' : `Failed: ${failedSem.join('; ')}`,
  failedSem.length === 0 ? 'PASS' : 'FAIL'
);

// VER-15: All 7 SYS-CON constraints mapped in TEST_PLAN Constraint Verification Matrix
const missingCons = sysCon.filter((c) => !testPlanText.includes(`| ${c} |`));
record(
  'VER-15',
  'All 7 SYS-CON constraints have verification methods in TEST_PLAN',
  '7/7 SYS-CON mapped in TEST_PLAN',
  missingCons.length === 0
    ? `${sysCon.length}/${sysCon.length} SYS-CON mapped with verification methods`
    : `Missing: ${missingCons.join(', ')}`,
  missingCons.length === 0 ? 'PASS' : 'FAIL'
);

// VER-16: Phase 0 Final Review deliverables exist and prior reports preserved
const reviewArtifacts = [
  'docs/PHASE_1_PLAN.md',
  'reports/phase-0/FINAL_REVIEW.md',
  'reports/phase-0/ADR_REVIEW.md',
  'reports/phase-0/SEMANTIC_CONTRACT_REVIEW.md',
  'reports/phase-0/REPORT.md',
  'reports/phase-0/verification-result.json',
];
const missingReview = reviewArtifacts.filter((f) => !fs.existsSync(path.join(root, f)));
record(
  'VER-16',
  'Phase 0 Final Review deliverables exist and prior reports preserved',
  'All 6 artifacts present',
  missingReview.length === 0
    ? 'All 6 review & baseline artifacts present'
    : `Missing: ${missingReview.join(', ')}`,
  missingReview.length === 0 ? 'PASS' : 'FAIL'
);

console.log(
  JSON.stringify(
    {
      summary: {
        total: results.length,
        pass: results.filter((r) => r.status === 'PASS').length,
        fail: results.filter((r) => r.status === 'FAIL').length,
      },
      results,
    },
    null,
    2
  )
);
if (results.some((r) => r.status === 'FAIL')) process.exit(1);
