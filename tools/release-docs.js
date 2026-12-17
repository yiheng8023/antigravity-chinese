// Only the introduction describes the current release. Older versions in the
// compatibility notice and maintenance links are valid historical references.
function readReleaseIntro(markdown) {
  const intro = markdown.split(/^## /m, 1)[0];
  const lines = intro.split(/\r?\n/);
  const target = lines.find(line => !line.startsWith('>') && line.includes('Antigravity App '));
  const versions = target?.match(/\*\*v([\d.]+)\*\*.*?Antigravity App (\d+\.\d+\.\d+)\s*\/\s*VS Code (?:扩展|extension) (\d+\.\d+\.\d+)/);
  const index = lines.findIndex(line => /^>\s*\*\*(?:兼容公告|Compatibility notice)/.test(line));
  const notice = [];
  for (let i = index; i >= 0 && lines[i]?.startsWith('>'); i++) notice.push(lines[i]);
  return { versions: versions?.slice(1), notice: notice.join('\n') };
}

function checkReleaseDocs(zh, en, version) {
  const left = readReleaseIntro(zh);
  const right = readReleaseIntro(en);
  if (!left.versions || !right.versions || left.versions[0] !== version ||
      left.versions.some((value, i) => value !== right.versions[i])) {
    return { ok: false, message: '核对中英文 README 开头的项目版本、桌面版本和 VS Code 扩展版本' };
  }
  if (!left.notice && !right.notice) return { ok: true };
  const signature = text => text.match(/\d{4}-\d{2}-\d{2}|https:\/\/[^)\s]+|v?\d+\.\d+\.\d+/g) || [];
  const currentTag = 'https://github.com/yiheng8023/antigravity-chinese/releases/tag/v' + version;
  const entries = signature(left.notice);
  if (!entries.includes(currentTag) || !entries.includes(left.versions[1]) ||
      entries.join('\n') !== signature(right.notice).join('\n')) {
    return { ok: false, message: '兼容公告须同时保留或撤下，保留时请核对日期、版本和发布链接' };
  }
  return { ok: true };
}

function checkCommandExamples(zh, en, scripts) {
  // Command names and options must agree, but users may see translated path examples.
  const examples = text => text.split(/\r?\n/)
    .filter(line => /^(?:node cli\.js|npm|bash) /.test(line))
    .map(line => line.trim().replace(/--path "<[^"]+>"/g, '--path "<path>"'));
  const commands = examples(zh);
  if (!commands.length || commands.join('\n') !== examples(en).join('\n')) {
    return { ok: false, message: '核对中英文 README 的命令、参数和示例顺序' };
  }
  for (const line of commands) {
    const script = line.match(/^npm run (\S+)/)?.[1];
    if (script && !Object.hasOwn(scripts, script)) {
      return { ok: false, message: 'package.json 未定义 README 中的 npm 脚本 ' + script };
    }
  }
  return { ok: true };
}

module.exports = { checkReleaseDocs, checkCommandExamples };
