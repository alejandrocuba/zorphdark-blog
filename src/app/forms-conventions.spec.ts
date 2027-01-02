import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
const SRC_APP_DIR = path.resolve(REPO_ROOT, 'src', 'app');

function collectAppTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectAppTsFiles(full));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      results.push(full);
    }
  }
  return results;
}

describe('Angular Signal Forms & WebMCP conventions', () => {
  const appFiles = collectAppTsFiles(SRC_APP_DIR);

  it('keeps @angular/forms in vitest.config.ts dedupe and server.deps.inline when installed', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const hasAngularForms = Boolean(pkg.dependencies?.['@angular/forms'] || pkg.devDependencies?.['@angular/forms']);
    if (!hasAngularForms) return;

    const vitestConfig = fs.readFileSync(path.join(REPO_ROOT, 'vitest.config.ts'), 'utf-8');
    const dedupeMatch = vitestConfig.match(/dedupe:\s*\[([^\]]*)\]/);
    const inlineMatch = vitestConfig.match(/inline:\s*\[([^\]]*)\]/);

    expect(dedupeMatch?.[1], 'vitest.config.ts resolve.dedupe must include @angular/forms').toContain(
      "'@angular/forms'",
    );
    expect(inlineMatch?.[1], 'vitest.config.ts test.server.deps.inline must include @angular/forms').toContain(
      "'@angular/forms'",
    );
  });

  it('bans legacy FormsModule and ReactiveFormsModule imports in src/app', () => {
    const offenders: string[] = [];
    for (const file of appFiles) {
      const source = fs.readFileSync(file, 'utf-8');
      if (/import\s+\{[^}]*\b(?:FormsModule|ReactiveFormsModule)\b[^}]*\}\s+from\s+['"]@angular\/forms['"]/.test(source)) {
        offenders.push(path.relative(REPO_ROOT, file));
      }
    }
    expect(offenders, `Use @angular/forms/signals instead of legacy forms modules in: ${offenders.join(', ')}`).toEqual(
      [],
    );
  });

  it('requires every <form> to declare WebMCP toolname and tooldescription attributes', () => {
    const missing: string[] = [];
    const unsafeAutosubmit: string[] = [];
    const formTagPattern = /<form\b([\s\S]*?)>/g;

    for (const file of appFiles) {
      const source = fs.readFileSync(file, 'utf-8');
      let match: RegExpExecArray | null;
      while ((match = formTagPattern.exec(source)) !== null) {
        const attrs = match[1];
        const rel = path.relative(REPO_ROOT, file);
        const toolnameMatch = attrs.match(/\btoolname="([^"]+)"/);
        const hasDescription = /\btooldescription="[^"]+"/.test(attrs);
        if (!toolnameMatch || !hasDescription) {
          missing.push(rel);
          continue;
        }
        const toolname = toolnameMatch[1];
        const hasAutosubmit = /\btoolautosubmit\b/.test(attrs);
        if (hasAutosubmit && !/(?:^|_)search(?:_|$)/.test(toolname)) {
          unsafeAutosubmit.push(`${rel} (${toolname})`);
        }
      }
    }

    expect(missing, `Every <form> must declare toolname and tooldescription: ${missing.join(', ')}`).toEqual([]);
    expect(
      unsafeAutosubmit,
      `toolautosubmit is only allowed on read-only search forms: ${unsafeAutosubmit.join(', ')}`,
    ).toEqual([]);
  });
});
