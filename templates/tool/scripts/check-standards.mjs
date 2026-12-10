// 개발팀 표준 점검: 인계 가능한 구조·기술 스택·계층 경계를 자동으로 확인한다. 위반이 있으면 종료 코드 1(CI 실패 → 배포 안 됨).
// 규칙 문서: ax-agent-kit 저장소 standards/ (01 기술 스택, 02 계층 경계, 03 인계 가능 구조)
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const violations = [];
const bad = (rule, msg, where = '') => violations.push(`[${rule}] ${msg}${where ? `  (${where})` : ''}`);
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));

// R1 필수 파일(인계 가능 구조)
for (const f of ['README.md', 'OWNERS', 'ax-tool.json', 'CHANGELOG.md', '.env.example', 'Dockerfile', 'tsconfig.json', 'docs/ARCHITECTURE.md', 'docs/RUNBOOK.md', 'package-lock.json'])
  if (!exists(f)) bad('R1', `필수 파일이 없습니다: ${f}`);

// R2 도구 메타데이터
let meta = null;
if (exists('ax-tool.json')) {
  try { meta = JSON.parse(read('ax-tool.json')); } catch { bad('R2', 'ax-tool.json이 올바른 JSON이 아닙니다'); }
}
if (meta) {
  for (const k of ['tool_id', 'owner', 'dept', 'purpose', 'data_classes', 'external_connections', 'stack'])
    if (meta[k] === undefined || meta[k] === '' || /TODO/i.test(JSON.stringify(meta[k]))) bad('R2', `ax-tool.json의 ${k}를 채워 주세요(TODO 금지)`);
  if (meta.tool_id && !/^ax-[a-z0-9-]{2,40}$/.test(meta.tool_id)) bad('R2', 'tool_id 형식 오류');
  const repoName = (process.env.GITHUB_REPOSITORY ?? '').split('/')[1];
  if (repoName && meta.tool_id && meta.tool_id !== repoName) bad('R2', `tool_id(${meta.tool_id})가 레포 이름(${repoName})과 다릅니다. 템플릿을 복사한 뒤 고치지 않은 것 같습니다`);
  if (meta.data_classes && !Array.isArray(meta.data_classes)) bad('R2', 'data_classes는 배열이어야 합니다');
}

// R3 담당자
if (exists('OWNERS')) {
  const owners = read('OWNERS').split('\n').filter((l) => /^owner\s*:/i.test(l) && !/TODO/i.test(l) && l.split(':')[1].trim());
  if (owners.length === 0) bad('R3', 'OWNERS에 "owner: <이름/이메일>" 줄이 한 개 이상 필요합니다(담당자 없는 도구는 운영할 수 없습니다)');
}

// R4 기술 스택(패키지·런타임)
if (exists('package.json')) {
  const pkg = JSON.parse(read('package.json'));
  if (!/>=\s*22/.test(pkg.engines?.node ?? '')) bad('R4', 'engines.node는 지원 중인 LTS(>=22)로 지정해야 합니다');
  for (const s of ['typecheck', 'lint', 'test', 'start']) if (!pkg.scripts?.[s]) bad('R4', `package.json scripts.${s}가 필요합니다`);
  const all = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [name, ver] of Object.entries(all))
    if (!/^\d+\.\d+\.\d+$/.test(ver)) bad('R4', `${name} 버전은 정확히 고정해야 합니다(^ ~ * latest git 금지): ${ver}`);
  for (const name of Object.keys(all)) if (['moment', 'request', 'left-pad'].includes(name)) bad('R4', `사용 금지 패키지: ${name}`);
}
if (exists('tsconfig.json')) {
  const ts = JSON.parse(read('tsconfig.json')).compilerOptions ?? {};
  if (ts.strict !== true) bad('R4', 'tsconfig strict가 켜져 있어야 합니다');
}

// R5 컨테이너
if (exists('Dockerfile')) {
  const d = read('Dockerfile');
  if (!/^FROM\s+node:22(\.\d+)*(-[a-z0-9.]+)?\s*$/m.test(d)) bad('R5', 'Dockerfile 기반 이미지는 node:22 계열(latest 금지)이어야 합니다');
  if (!/^USER\s+(?!root\b)\S+/m.test(d)) bad('R5', 'Dockerfile에 비루트 USER가 필요합니다');
  if (/^ADD\s+https?:/m.test(d)) bad('R5', 'Dockerfile에서 원격 ADD 금지');
}

// R6 계층 경계: ui → services → repositories → domain. 설정(config)만 환경 변수를 읽는다.
const LAYERS = {
  ui: ['services', 'domain', 'config'],
  services: ['repositories', 'domain', 'config', 'adapters'],
  repositories: ['domain', 'config'],
  adapters: ['domain', 'config'],
  domain: [],
};
const DB_LIBS = /^(pg|mysql2?|mongodb|redis|ioredis|@aws-sdk\/|knex|prisma|@prisma\/|typeorm|sequelize)/;
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
const src = path.join(root, 'src');
if (fs.existsSync(src)) {
  for (const file of walk(src).filter((f) => /\.(ts|tsx|js|mjs)$/.test(f))) {
    const rel = path.relative(src, file);
    const layer = rel.split(path.sep)[0];
    const text = fs.readFileSync(file, 'utf8');
    const where = (i) => `src/${rel}:${text.slice(0, i).split('\n').length}`;
    const isRootFile = ['config.ts', 'app.ts', 'server.ts'].includes(rel);
    if (!isRootFile && !LAYERS[layer]) bad('R6', `src 바로 아래 허용된 계층이 아닙니다: ${rel} (ui, services, repositories, adapters, domain)`);
    for (const m of text.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      if (spec.startsWith('node:')) continue;
      if (spec.startsWith('.')) {
        const target = path.relative(src, path.resolve(path.dirname(file), spec));
        const tl = target.split(path.sep)[0].replace(/\.(ts|js|mjs)$/, '');
        if (LAYERS[layer] && tl !== layer && !LAYERS[layer].includes(tl))
          bad('R6', `계층 위반: ${layer} 계층이 ${tl}을(를) 가져올 수 없습니다`, where(m.index));
      } else if (DB_LIBS.test(spec) && !['repositories', 'adapters'].includes(layer)) {
        bad('R6', `데이터·외부 서비스 라이브러리(${spec})는 repositories/adapters 계층에서만 쓸 수 있습니다`, where(m.index));
      }
    }
    if (/process\.env/.test(text) && rel !== 'config.ts') bad('R6', 'process.env는 src/config.ts에서만 읽을 수 있습니다', `src/${rel}`);
    if (/\bfetch\(|XMLHttpRequest|axios/.test(text) && !['adapters', 'repositories'].includes(layer)) bad('R6', '외부 호출(fetch 등)은 adapters/repositories 계층에서만 할 수 있습니다', `src/${rel}`);
  }
} else bad('R1', 'src 폴더가 없습니다');

// R7 테스트
const testDir = path.join(root, 'test');
if (!fs.existsSync(testDir) || walk(testDir).filter((f) => /\.test\.(ts|js|mjs)$/.test(f)).length === 0) bad('R7', '테스트 파일(test/*.test.ts)이 한 개 이상 필요합니다');

// R8 비밀값 흔적(최소 검사: 실제 검사는 gitleaks가 한다)
if (exists('.env')) bad('R8', '환경 변수 실파일(.env)은 레포에 두지 않습니다(.env.example만)');

if (violations.length) {
  console.error(`표준 위반 ${violations.length}건:\n` + violations.map((v) => ' - ' + v).join('\n'));
  process.exit(1);
}
console.log('표준 점검 통과(R1~R8)');
