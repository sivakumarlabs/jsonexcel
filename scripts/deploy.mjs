// Builds and deploys the site to Cloudflare Pages (direct upload with wrangler).
//
//   node scripts/deploy.mjs staging      from the `staging` branch → staging.jsonexcel.pages.dev
//   node scripts/deploy.mjs production   from the `main` branch    → jsonexcel.pages.dev (and jsonexcel.com)
//
// Refuses to deploy from the wrong branch, with uncommitted changes, or with commits that aren't
// on GitHub, so GitHub always shows exactly what each environment runs.
import { execSync } from 'node:child_process';

const TARGETS = {
  staging: { branch: 'staging', pagesBranch: 'staging' },
  production: { branch: 'main', pagesBranch: 'main' },
};
const PROJECT = 'jsonexcel';
const DIST = 'apps/web/dist/web/browser';

const git = (args) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
const fail = (message) => {
  console.error(`deploy: ${message}`);
  process.exit(1);
};

const target = TARGETS[process.argv[2]];
if (!target) fail('usage: node scripts/deploy.mjs <staging|production>');

const branch = git('rev-parse --abbrev-ref HEAD');
if (branch !== target.branch) fail(`deploy ${process.argv[2]} from the "${target.branch}" branch (you are on "${branch}").`);
if (git('status --porcelain')) fail('commit or stash your changes first; only committed code is deployed.');

git(`fetch --quiet origin ${target.branch}`);
const head = git('rev-parse HEAD');
if (head !== git(`rev-parse origin/${target.branch}`)) fail(`push "${target.branch}" to GitHub first, so it matches what gets deployed.`);

const message = git('log -1 --format=%s').replace(/"/g, "'");
execSync('npm run build', { stdio: 'inherit' });
execSync(
  `wrangler pages deploy ${DIST} --project-name=${PROJECT} --branch=${target.pagesBranch} ` +
    `--commit-hash=${head} --commit-message="${message}" --commit-dirty=false`,
  { stdio: 'inherit' },
);
