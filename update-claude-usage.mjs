// Claude Code·Antigravity(agy) 토큰 사용량 카드(assets/*-usage.svg)를 갱신하고 푸시한다. 작업 스케줄러가 매일 자정에 실행.
// 사용량 기록은 이 컴퓨터에만 있어서 GitHub Actions가 아니라 로컬에서 실행해야 함.
//   node update-claude-usage.mjs            갱신 + 커밋 + 푸시
//   node update-claude-usage.mjs --no-push  갱신만
//   node update-claude-usage.mjs --test     자체 점검
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";

// file: data/{file}-usage.json, assets/{file}-usage.svg / command: ccusage 하위 명령
const AGENTS = [
  {
    file: "claude",
    command: "claude",
    title: "Claude Code",
    plan: "Max",
    palette:
      ".l0{fill:#ebedf0}.l1{fill:#f4c9b8}.l2{fill:#e89e80}.l3{fill:#d97757}.l4{fill:#b3532f}.dot{fill:#d97757}.pill{stroke:#d97757}.plan{fill:#b3532f}",
    dark: ".l0{fill:#21262d}.l1{fill:#5a2e1f}.l2{fill:#8f4428}.l3{fill:#d97757}.l4{fill:#f0a283}.plan{fill:#f0a283}",
  },
  {
    file: "agy",
    command: "antigravity",
    title: "Antigravity",
    plan: "Pro",
    palette:
      ".l0{fill:#ebedf0}.l1{fill:#b6d4fe}.l2{fill:#6ea8fe}.l3{fill:#2f81f7}.l4{fill:#1f5fbf}.dot{fill:#2f81f7}.pill{stroke:#2f81f7}.plan{fill:#1f5fbf}",
    dark: ".l0{fill:#21262d}.l1{fill:#0c2d6b}.l2{fill:#1158c7}.l3{fill:#388bfd}.l4{fill:#79c0ff}.plan{fill:#79c0ff}",
  },
];
const KEYS = ["input", "output", "cacheWrite", "cacheRead"];
const sum = (d) => KEYS.reduce((s, k) => s + (d[k] ?? 0), 0);

// Claude Code는 30일, agy는 2주(작업 스케줄러 정리) 지난 로그가 지워지므로, 날짜별 값을 저장해 두고 합계가 큰 쪽을 유지
export function merge(saved, fresh) {
  const out = { ...saved };
  for (const [day, d] of Object.entries(fresh)) if (!out[day] || sum(d) > sum(out[day])) out[day] = d;
  return out;
}

const fmt = (n) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n);

const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const iso = (t) => new Date(t).toISOString().slice(0, 10);

// 잔디 칸 수: 기록이 있는 기간에 맞춤 (최소 6주, 카드 폭에 들어가는 최대 9주). 날짜는 카드에 글자로 표시하지 않음
function range(today, first) {
  const end = utc(today) - 864e5; // 자정에 실행되므로 막 시작된 오늘은 빼고 어제까지 그림
  const weeks = Math.min(9, Math.max(6, Math.ceil((end - utc(first)) / 864e5 / 7) + 1));
  const start = end - (new Date(end).getUTCDay() + 7 * (weeks - 1)) * 864e5;
  const dates = [];
  for (let t = start; t <= end; t += 864e5) dates.push(iso(t));
  return { weeks, dates };
}

function grid({ weeks, dates }, value) {
  const best = Math.max(0, ...dates.map(value)) || 1;
  const left = 396 - weeks * 18 + 4; // 오른쪽 끝에 맞춰 정렬
  return dates
    .map((d, i) => {
      const v = value(d);
      const level = v ? Math.min(4, Math.ceil((v / best) * 4)) : 0;
      return `<rect class="l${level}" x="${left + Math.floor(i / 7) * 18}" y="${58 + (i % 7) * 18}" width="14" height="14" rx="3"/>`;
    })
    .join("");
}

// 카드 틀: 제목 + 요금제 배지, 왼쪽 수치 두 개, 오른쪽 잔디
function frame({ title, plan, label, stats, cells, palette, dark }) {
  const pw = plan.length * 7 + 22; // 배지 폭 (12px 영문 기준 대략치)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="200" viewBox="0 0 420 200" role="img" aria-label="${label}">
<style>
  .bg{fill:#ffffff;stroke:#d1d9e0}.title{font:600 16px -apple-system,'Segoe UI','Noto Sans KR',sans-serif;fill:#1f2328}
  .label{font:12px -apple-system,'Segoe UI','Noto Sans KR',sans-serif;fill:#59636e}
  .big{font:700 30px ui-monospace,SFMono-Regular,Consolas,monospace;fill:#1f2328}
  .ko{font:700 26px -apple-system,'Segoe UI','Noto Sans KR',sans-serif;fill:#1f2328}
  .pill{fill:none}.plan{font:700 12px -apple-system,'Segoe UI',sans-serif}
  ${palette}
  @media (prefers-color-scheme: dark){.bg{fill:#0d1117;stroke:#3d444d}.title,.big,.ko{fill:#e6edf3}.label{fill:#9198a1}
  ${dark}}
</style>
<rect class="bg" x="0.5" y="0.5" width="419" height="199" rx="8"/>
<circle class="dot" cx="30" cy="31" r="5"/>
<text x="44" y="36" class="title">${title}</text>
<rect class="pill" x="${396 - pw}" y="19.5" width="${pw}" height="22" rx="11"/>
<text x="${396 - pw / 2}" y="35" text-anchor="middle" class="plan">${plan}</text>
${stats.map(([l, v], i) => `<text x="24" y="${78 + i * 66}" class="label">${l}</text><text x="24" y="${112 + i * 66}" class="${/[^\x00-\x7f]/.test(v) ? "ko" : "big"}">${v}</text>`).join("\n")}
${cells}
</svg>
`;
}

export function card(days, today, { title, plan, palette, dark }) {
  const totals = Object.fromEntries(Object.entries(days).map(([d, v]) => [d, sum(v)]));
  const total = Object.values(totals).reduce((s, v) => s + v, 0);
  const best = Math.max(0, ...Object.values(totals));
  const first = Object.keys(totals).sort()[0] ?? today;
  return frame({
    title,
    plan,
    label: `${title} 토큰 사용량: 누적 ${fmt(total)}, 하루 최다 ${fmt(best)}`,
    stats: [["누적 토큰", fmt(total)], ["하루 최다 사용", fmt(best)]],
    cells: grid(range(today, first), (d) => totals[d] ?? 0),
    palette,
    dark,
  });
}

if (process.argv.includes("--test")) {
  const a = { input: 1, output: 2, cacheWrite: 3, cacheRead: 4 };
  const b = { input: 0, output: 0, cacheWrite: 0, cacheRead: 5 };
  assert.deepEqual(merge({ "2026-11-01": a, "2026-12-01": a }, { "2026-12-01": b, "2026-12-02": b }), {
    "2026-11-01": a, // 로그가 지워진 날도 남아 있어야 함
    "2026-12-01": a, // 합계 10 > 5
    "2026-12-02": b,
  });
  assert.equal(fmt(1234), "1.2K");
  assert.equal(fmt(4_005_427_930), "4.0B");
  const svg = card({ "2026-12-16": a, "2026-12-17": { ...a, cacheRead: 14 } }, "2026-12-18", AGENTS[0]);
  assert.match(svg, />30<\/text>/); // 누적 = 10 + 20
  assert.match(svg, />20<\/text>/); // 하루 최다
  assert.equal((svg.match(/<rect class="l/g) ?? []).length, 7 * 5 + 5); // 최소 6주, 12-17(목)이 속한 주는 일~목 5칸
  assert.equal(svg.match(/<rect class="l\d/g).at(-1), '<rect class="l4'); // 18일에 실행하면 마지막 칸은 17일
  assert.doesNotMatch(svg, /\d{4}-\d{2}-\d{2}/); // 날짜는 카드에 표시하지 않음
  console.log("ok");
  process.exit(0);
}

const today = new Date().toLocaleDateString("sv-SE"); // 로컬 날짜 YYYY-MM-DD
for (const agent of AGENTS) {
  const data = new URL(`./data/${agent.file}-usage.json`, import.meta.url);
  // 그냥 `ccusage daily`는 모든 CLI를 합산하므로 에이전트별 명령을 써야 함
  const report = JSON.parse(
    execSync(`npx -y ccusage@latest ${agent.command} daily --json`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
  );
  const fresh = Object.fromEntries(
    report.daily.map((d) => {
      const [input, cacheWrite, cacheRead] = [d.inputTokens, d.cacheCreationTokens, d.cacheReadTokens];
      // agy의 thinking 토큰은 outputTokens에 없고 totalTokens에만 있어서 합계에서 역산
      return [d.date, { input, output: d.totalTokens - input - cacheWrite - cacheRead, cacheWrite, cacheRead }];
    }),
  );
  const days = merge(existsSync(data) ? JSON.parse(readFileSync(data, "utf8")) : {}, fresh);

  writeFileSync(data, JSON.stringify(days, null, 2) + "\n");
  writeFileSync(new URL(`./assets/${agent.file}-usage.svg`, import.meta.url), card(days, today, agent));
  console.log(`updated ${agent.title}: total ${fmt(Object.values(days).reduce((s, d) => s + sum(d), 0))}`);
}

if (!process.argv.includes("--no-push")) {
  const cwd = new URL(".", import.meta.url);
  execSync("git add data/*-usage.json assets/*-usage.svg", { cwd });
  if (execSync("git status --porcelain", { cwd, encoding: "utf8" }).trim()) {
    execSync('git commit -m "chore: AI 사용량 갱신"', { cwd, stdio: "inherit" });
    execSync("git push", { cwd, stdio: "inherit" });
  } else console.log("no change");
}
