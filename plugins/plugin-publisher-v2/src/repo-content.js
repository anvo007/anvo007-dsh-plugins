/**
 * Repository content generation for the v2 workspace publisher: the root
 * README of a pnpm-workspace repository, license texts, a default .gitignore,
 * the pnpm-workspace.yaml itself, and the GitHub Pages showcase (workspace
 * index plus a playable page per detected game plugin).
 *
 * Every renderer is pure and deterministic for the same inputs, so the
 * prepare and publish phases produce byte-identical content.
 */

/** The install snippet every generated document shows. */
export function installUrl(owner, repo) {
  return `https://github.com/${owner}/${repo}`;
}

/**
 * The install spec for one plugin inside the workspace repository. pnpm (and
 * with it the DeepSeek Harness Plugin Manager) accepts a `#path:` fragment
 * that selects a subdirectory of the git repository as the package.
 */
export function installSpec(owner, repo, dir) {
  return `github:${owner}/${repo}#path:/plugins/${dir}`;
}

/** The GitHub tree URL showing one plugin's folder inside the repository. */
export function treeUrl(owner, repo, branch, dir) {
  return `https://github.com/${owner}/${repo}/tree/${branch}/plugins/${dir}`;
}

export function pagesUrl(owner, repo) {
  return `https://${owner}.github.io/${repo}/`;
}

// ---------------------------------------------------------------------------
// Licenses
// ---------------------------------------------------------------------------

const YEAR = () => String(new Date().getFullYear());

/** License choices offered in the panel, in display order. */
export const LICENSES = {
  mit: {
    label: 'MIT',
    render: (year, holder) => `MIT License

Copyright (c) ${year} ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
  },
  'apache-2.0': {
    label: 'Apache License 2.0',
    render: (year, holder) => `                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright ${year} ${holder}

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
`,
  },
  'bsd-3-clause': {
    label: 'BSD 3-Clause',
    render: (year, holder) => `BSD 3-Clause License

Copyright (c) ${year}, ${holder}
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`,
  },
  isc: {
    label: 'ISC',
    render: (year, holder) => `ISC License

Copyright (c) ${year} ${holder}

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
`,
  },
  unlicense: {
    label: 'The Unlicense',
    render: () => `This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <https://unlicense.org>
`,
  },
};

/** @returns {string} the license text for an id, or '' for 'none'/unknown. */
export function renderLicense(id, holder) {
  const license = Object.hasOwn(LICENSES, id) ? LICENSES[id] : null;
  return license === null ? '' : license.render(YEAR(), holder);
}

/** @returns {string} the human label for a license id. */
export function licenseLabel(id) {
  return Object.hasOwn(LICENSES, id) ? LICENSES[id].label : '';
}

// ---------------------------------------------------------------------------
// .gitignore
// ---------------------------------------------------------------------------

export function renderGitignore() {
  return `# Dependencies are installed by DeepSeek Harness and pnpm, never committed.
node_modules/

# Local state and logs.
*.log
pnpm-debug.log*
npm-debug.log*
.DS_Store
`;
}

// ---------------------------------------------------------------------------
// pnpm workspace
// ---------------------------------------------------------------------------

/**
 * The official pnpm workspace file for the repository root. Every folder
 * under plugins/ is one independent DeepSeek Harness bundle package, each
 * with its own package.json declaring dsh.bundle.patch.
 */
export function renderPnpmWorkspace() {
  return `# Official pnpm workspace for this DeepSeek Harness plugin repository.
# Every folder under plugins/ is an independent DSH bundle package: it
# carries its own package.json (declaring "dsh": { "bundle": { "patch": ... } }),
# its cordis.patch.yml, and its sources.
packages:
  - 'plugins/*'
`;
}

// ---------------------------------------------------------------------------
// README
// ---------------------------------------------------------------------------

/** Render a sorted path list as a nested markdown bullet tree. */
export function renderFileTree(paths) {
  /** @type {Map<string, Set<string>>} directory path -> child names */
  const dirs = new Map();
  const ensure = (name) => {
    if (!dirs.has(name)) dirs.set(name, new Set());
    return dirs.get(name);
  };
  for (const rel of [...paths].sort()) {
    const parts = rel.split('/');
    let current = '';
    for (let i = 0; i < parts.length - 1; i += 1) {
      ensure(current).add(parts[i]);
      current = current === '' ? parts[i] : `${current}/${parts[i]}`;
      ensure(current);
    }
    ensure(current).add(parts[parts.length - 1]);
  }
  /** @type {string[]} */
  const lines = [];
  const walk = (dir, depth) => {
    const names = [...(dirs.get(dir) ?? [])].sort((a, b) => {
      const childOf = (name) => (dir === '' ? name : `${dir}/${name}`);
      const aDir = dirs.has(childOf(a));
      const bDir = dirs.has(childOf(b));
      if (aDir !== bDir) return aDir ? -1 : 1;
      return a.localeCompare(b);
    });
    for (const name of names) {
      const childPath = dir === '' ? name : `${dir}/${name}`;
      if (dirs.has(childPath)) {
        lines.push(`${'  '.repeat(depth)}- ${name}/`);
        walk(childPath, depth + 1);
      } else {
        lines.push(`${'  '.repeat(depth)}- ${name}`);
      }
    }
  };
  walk('', 0);
  return lines.join('\n');
}

/**
 * Render the root README of the workspace repository: what the repository
 * is, how to install each plugin, the per-plugin specs, and the layout.
 * @param {object} options
 * @param {string} options.owner
 * @param {string} options.repo
 * @param {string} options.description - repository description ('' when none)
 * @param {string} options.licenseLabel - '' when no license
 * @param {string | null} options.pagesUrl - set when Pages was requested
 * @param {Array<{ dir: string, name: string, version: string, description: string, hasClient: boolean, gameHint: boolean, playable: boolean }>} options.plugins
 * @param {string[]} options.filePaths - every repository path, for the layout tree
 */
export function renderWorkspaceReadme(options) {
  const url = installUrl(options.owner, options.repo);
  const lines = [
    `# ${options.owner}/${options.repo}`,
    '',
  ];
  if (options.description !== '') lines.push(options.description, '');
  lines.push(
    'A pnpm workspace of DeepSeek Harness plugin bundles. Every folder under `plugins/` is an independent bundle package: it carries its own `package.json` (declaring `dsh.bundle.patch`), its `cordis.patch.yml`, and its sources.',
    '',
    '## Install a plugin with DeepSeek Harness',
    '',
    'Each plugin installs from this repository with the repository URL plus a `#path:` subdirectory spec:',
    '',
    '1. Open DeepSeek Harness and go to **Plugins** (the Plugin Manager).',
    '2. Choose **Add plugin** and paste the plugin\'s install spec:',
    '',
  );
  for (const plugin of options.plugins) {
    lines.push(
      `   - **${plugin.name}** v${plugin.version} — \`${installSpec(options.owner, options.repo, plugin.dir)}\``,
    );
  }
  lines.push(
    '',
    `   The plain repository URL ${url} lists every plugin; the spec above selects one package inside the workspace.`,
    '',
    '3. When the install finishes, the plugin\'s rows are active and it is ready to use.',
    '',
    '## Plugins',
    '',
  );
  for (const plugin of options.plugins) {
    lines.push(
      `### ${plugin.name} v${plugin.version}`,
      '',
    );
    if (plugin.description !== '') lines.push(plugin.description, '');
    lines.push(
      `- **Directory:** \`plugins/${plugin.dir}/\``,
      `- **Type:** ${plugin.hasClient ? 'Web panel bundle (Host + Client)' : 'Host bundle'}${plugin.gameHint ? ' · game' : ''}`,
      `- **Install:** \`${installSpec(options.owner, options.repo, plugin.dir)}\``,
    );
    if (plugin.playable && options.pagesUrl !== null && options.pagesUrl !== '') {
      lines.push(`- **Playable page:** ${options.pagesUrl}games/${plugin.dir}/index.html`);
    }
    lines.push('');
  }
  lines.push(
    '## Workspace layout',
    '',
    renderFileTree(options.filePaths),
    '',
    '## Working on this workspace',
    '',
    'The repository is an official pnpm workspace: run `pnpm install` at the root to link every `plugins/*` package, and `pnpm -C plugins/<name> …` to work on one bundle.',
    '',
  );
  if (options.licenseLabel !== '') {
    lines.push(`## License`, '', `Released under the ${options.licenseLabel}.`, '');
  }
  lines.push(
    '---',
    '',
    'Published with the DeepSeek Harness **plugin-publisher-v2** plugin.',
    '',
  );
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// GitHub Pages landing page
// ---------------------------------------------------------------------------

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Make an SVG safe to inline into the generated page: drop scripts, event
 * handler attributes, javascript: URLs, and embedded HTML objects.
 */
export function sanitizeSvg(svg) {
  return String(svg)
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/?>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(?:iframe|embed|object)\b[\s\S]*?<\/(?:iframe|embed|object)>/gi, '')
    .replace(/<(?:iframe|embed|object)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z-]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z-]+\s*=\s*'[^']*'/gi, '')
    .replace(/\bon[a-z-]+\s*=\s*[^\s>]+/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '');
}

// ---------------------------------------------------------------------------
// Playable game page
// ---------------------------------------------------------------------------

/**
 * CSS custom properties for the DeepSeek Harness theme tokens that the game
 * plugins reference without a fallback, in light and dark variants. The
 * standalone page resolves them from `prefers-color-scheme`, so a published
 * game keeps the appearance it has inside the Harness web app.
 */
const GAME_THEME_CSS = `
:root {
  color-scheme: light dark;
  --dsw-alias-bg-base: #f6f7f9;
  --dsw-alias-bg-page-primary: #f6f7f9;
  --dsw-alias-bg-l0: #eceef2;
  --dsw-alias-bg-layer-0: #eceef2;
  --dsw-alias-bg-layer-1: #ffffff;
  --dsw-alias-bg-layer-2: #e8ebf0;
  --dsw-alias-label-primary: #1c2025;
  --dsw-alias-label: #1c2025;
  --dsw-alias-label-secondary: #57606a;
  --dsw-alias-text-primary: #1c2025;
  --dsw-alias-text-l1: #1c2025;
  --dsw-alias-text-l2: #57606a;
  --dsw-alias-text-l3: #8b949e;
  --dsw-alias-text-main: #1c2025;
  --dsw-alias-text-tertiary: #57606a;
  --dsw-alias-text-strong: #1c2025;
  --dsw-alias-fg-default: #1c2025;
  --dsw-alias-fg-1: #1c2025;
  --dsw-alias-fg-primary: #1c2025;
  --dsw-alias-border-l1: #d8dde3;
  --dsw-alias-border: #d8dde3;
  --dsw-alias-border-l2: #0000001a;
  --dsw-alias-accent: #4176e6;
  --dsw-alias-brand-primary: #0f1115;
  --dsw-alias-state-error-primary: #ec1313;
  --dsw-alias-state-success-primary: #22c55e;
  --dsw-alias-state-warn-primary: #f59e0b;
}
@media (prefers-color-scheme: dark) {
  :root {
    --dsw-alias-bg-base: #0f1115;
    --dsw-alias-bg-page-primary: #0f1115;
    --dsw-alias-bg-l0: #15181d;
    --dsw-alias-bg-layer-0: #15181d;
    --dsw-alias-bg-layer-1: #1c2026;
    --dsw-alias-bg-layer-2: #232830;
    --dsw-alias-label-primary: #e6edf3;
    --dsw-alias-label: #e6edf3;
    --dsw-alias-label-secondary: #8b949e;
    --dsw-alias-text-primary: #e6edf3;
    --dsw-alias-text-l1: #e6edf3;
    --dsw-alias-text-l2: #8b949e;
    --dsw-alias-text-l3: #6e7681;
    --dsw-alias-text-main: #e6edf3;
    --dsw-alias-text-tertiary: #8b949e;
    --dsw-alias-text-strong: #e6edf3;
    --dsw-alias-fg-default: #e6edf3;
    --dsw-alias-fg-1: #e6edf3;
    --dsw-alias-fg-primary: #e6edf3;
    --dsw-alias-border-l1: #2d333b;
    --dsw-alias-border: #2d333b;
    --dsw-alias-border-l2: #ffffff1f;
    --dsw-alias-accent: #5686fe;
    --dsw-alias-brand-primary: #f9fafb;
    --dsw-alias-state-error-primary: #f25a5a;
    --dsw-alias-state-success-primary: #22c55e;
    --dsw-alias-state-warn-primary: #f59e0b;
  }
}
`;

/**
 * Render the playable GitHub Pages page: a slim Harness-styled bar with the
 * game name and install actions, and the game itself mounted full-screen. The
 * game code is served as the sibling `game.js` (the plugin's client.js served
 * verbatim); this page provides the tiny module-loader / React / cordis-context
 * shim that lets the client plugin run outside the Harness web app.
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.description
 * @param {string} options.owner
 * @param {string} options.repo
 * @param {string} options.iconSvg - raw icon.svg content, possibly ''
 */
export function renderPlayableGame(options) {
  const url = installUrl(options.owner, options.repo);
  const spec = installSpec(options.owner, options.repo, options.dir);
  const icon =
    options.iconSvg !== '' && options.iconSvg !== undefined
      ? sanitizeSvg(options.iconSvg).trim()
      : '';
  const iconBlock = icon !== '' ? `<span class="pp-bar-icon" aria-hidden="true">${icon}</span>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(options.title)}</title>
<meta name="description" content="${escapeHtml(options.description)}">
<style>
${GAME_THEME_CSS}
* { box-sizing: border-box; }
html, body { height: 100%; }
body {
  margin: 0;
  display: flex;
  flex-direction: column;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
.pp-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.pp-bar-icon { width: 22px; height: 22px; display: inline-flex; flex: none; }
.pp-bar-icon svg { width: 22px; height: 22px; display: block; }
.pp-bar-title { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pp-bar-spacer { margin-left: auto; }
.pp-install {
  background: var(--dsw-alias-accent);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.pp-gh { color: var(--dsw-alias-label-secondary); font-size: 13px; text-decoration: none; white-space: nowrap; }
.pp-gh:hover { color: var(--dsw-alias-label-primary); }
#pp-game { flex: 1 1 auto; min-height: 0; position: relative; overflow: hidden; }
.pp-error { padding: 32px 24px; color: var(--dsw-alias-label-secondary); font-size: 14px; line-height: 1.6; }
.pp-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}
.pp-modal[hidden] { display: none; }
.pp-modal-card {
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  width: min(480px, 100%);
  max-height: 80vh;
  overflow: auto;
}
.pp-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  font-weight: 600;
}
.pp-modal-close { background: none; border: none; font-size: 20px; line-height: 1; cursor: pointer; color: var(--dsw-alias-label-secondary); padding: 0 4px; }
.pp-modal-body { padding: 14px 16px 18px; }
.pp-modal-body ol { margin: 8px 0 12px; padding-left: 22px; }
.pp-modal-body pre { background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 10px 12px; overflow-x: auto; margin: 10px 0; }
.pp-modal-body code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; word-break: break-all; }
.pp-modal-body .pp-muted { color: var(--dsw-alias-label-secondary); font-size: 13px; }
.pp-modal-body a { color: var(--dsw-alias-accent); }
</style>
</head>
<body>
<div class="pp-bar">
${iconBlock}
<span class="pp-bar-title">${escapeHtml(options.title)}</span>
<span class="pp-bar-spacer"></span>
<a class="pp-gh" href="../index.html">Workspace ↩</a>
<button class="pp-install" id="pp-install" type="button">Install in DeepSeek Harness</button>
<a class="pp-gh" href="${escapeHtml(url)}" target="_blank" rel="noopener">GitHub ↗</a>
</div>
<div id="pp-game"></div>
<div class="pp-modal" id="pp-modal" hidden>
  <div class="pp-modal-card" role="dialog" aria-modal="true" aria-label="Install instructions">
    <div class="pp-modal-head">
      <span>Install ${escapeHtml(options.title)}</span>
      <button class="pp-modal-close" id="pp-modal-close" type="button" aria-label="Close">×</button>
    </div>
    <div class="pp-modal-body">
      <ol>
        <li>Open DeepSeek Harness and go to <strong>Plugins</strong> (the Plugin Manager).</li>
        <li>Choose <strong>Add plugin</strong> and paste this plugin's install spec (the repository URL with its subdirectory):</li>
      </ol>
      <pre><code>${escapeHtml(spec)}</code></pre>
      <p class="pp-muted">The repository itself lives at <code>${escapeHtml(url)}</code>; the spec selects <code>plugins/${escapeHtml(options.dir)}/</code> inside the workspace.</p>
      <p><a href="${escapeHtml(url)}" target="_blank" rel="noopener">View the source on GitHub ↗</a></p>
    </div>
  </div>
</div>
<script src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
<script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<script>
window.__ppGameModule = null;
window.__ModuleLoader__ = { load: function (def) { window.__ppGameModule = def; } };
</script>
<script src="./game.js"></script>
<script>
(function () {
  'use strict';
  var gameRoot = document.getElementById('pp-game');
  function fail(message) {
    gameRoot.textContent = '';
    var box = document.createElement('div');
    box.className = 'pp-error';
    box.textContent = message;
    gameRoot.appendChild(box);
  }
  var modal = document.getElementById('pp-modal');
  function closeModal() { modal.hidden = true; }
  document.getElementById('pp-install').addEventListener('click', function () { modal.hidden = false; });
  document.getElementById('pp-modal-close').addEventListener('click', closeModal);
  modal.addEventListener('click', function (event) { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') closeModal(); });
  try {
    if (!window.React || !window.ReactDOM) {
      fail('React could not be loaded from the CDN. Check the connection and reload the page.');
      return;
    }
    var module = window.__ppGameModule;
    if (!module || typeof module.factory !== 'function') {
      fail('The plugin script did not register with the module loader.');
      return;
    }
    var React = window.React;
    var plugin;
    try {
      plugin = module.factory(function require(name) {
        if (name === 'react') return React;
        throw new Error('the pages runtime only provides "react" (requested "' + name + '")');
      });
    } catch (err) {
      fail('The plugin factory failed: ' + (err && err.message ? err.message : String(err)));
      return;
    }
    var dictionaries = Object.create(null);
    var main = null;
    // Minimal locale store mirroring the Harness LocaleFace: a snapshot
    // carries the active language plus a revision that bumps on every change
    // (React useSyncExternalStore reads the revision and re-renders), and
    // bound translators interpolate {param} placeholders like the real
    // service does.
    var localeRevision = 0;
    var localeListeners = [];
    function browserLanguage() {
      var language = String((typeof navigator !== 'undefined' && navigator.language) || 'en').toLowerCase();
      return { language: language, base: language.split('-')[0] };
    }
    function resolveActiveLocale() {
      var nav = browserLanguage();
      for (var ns in dictionaries) {
        var dict = dictionaries[ns] || {};
        if (dict[nav.language]) return nav.language;
        if (dict[nav.base]) return nav.base;
        if (dict.en) return 'en';
      }
      return nav.base;
    }
    var localeSnapshot = { active: resolveActiveLocale(), revision: 0 };
    function publishLocale() {
      localeRevision += 1;
      localeSnapshot = { active: resolveActiveLocale(), revision: localeRevision };
      var pending = localeListeners.slice();
      for (var i = 0; i < pending.length; i += 1) {
        try { pending[i](); } catch (err) { /* a crashing subscriber must not break the page */ }
      }
    }
    var ctx = {
      // The Harness runtime drains generator effects (yielded disposables are
      // tracked for cleanup). The page shim only needs the body to run, so a
      // generator result is advanced to completion; plain results run as-is.
      effect: function (fn) {
        var result = fn();
        if (result !== null && typeof result === 'object' && typeof result.next === 'function') {
          var step = result.next();
          while (step && !step.done) step = result.next();
        }
      },
      locale: {
        register: function (ns, dict) {
          dictionaries[ns] = dict || {};
          publishLocale();
        },
        bind: function (ns) {
          return function (key, params) {
            var nav = browserLanguage();
            var dict = dictionaries[ns] || {};
            var table = dict[nav.language] || dict[nav.base] || dict.en;
            var common = dictionaries.common || {};
            var template;
            if (table && Object.prototype.hasOwnProperty.call(table, key)) template = table[key];
            else if (ns !== 'common' && Object.prototype.hasOwnProperty.call(common, key)) template = common[key];
            else template = key;
            if (!params) return template;
            // Backslashes are doubled: this regex lives inside the template
            // literal that builds the page, so \\{ / \\w must survive to the
            // generated script as \\{ / \\w regex escapes.
            return String(template).replace(/\\{(\\w+)\\}/g, function (match, name) {
              return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match;
            });
          };
        },
        // LocaleFace subscribe/getSnapshot pair.
        subscribe: function (fn) {
          localeListeners.push(fn);
          return function () {
            var index = localeListeners.indexOf(fn);
            if (index !== -1) localeListeners.splice(index, 1);
          };
        },
        getSnapshot: function () {
          return localeSnapshot;
        },
      },
      slots: {
        inject: function (name, fn) { fn(); },
        register: function (desc, Component) {
          if (desc && desc.name === 'main' && typeof Component === 'function') {
            main = { desc: desc, Component: Component };
          }
        },
      },
    };
    try {
      plugin.apply(ctx);
    } catch (err) {
      fail('The plugin could not start: ' + (err && err.message ? err.message : String(err)));
      return;
    }
    if (!main) {
      fail('The plugin did not register a main panel, so there is nothing to play here.');
      return;
    }
    var props = {};
    try {
      props = (main.desc && typeof main.desc.inject === 'function' ? main.desc.inject() : null) || {};
    } catch (err) {
      props = {};
    }
    window.ReactDOM.createRoot(gameRoot).render(React.createElement(main.Component, props));
  } catch (err) {
    fail('Unexpected error while starting the game: ' + (err && err.message ? err.message : String(err)));
  }
})();
</script>
</body>
</html>
`;
}

/**
 * Render the GitHub Pages showcase for the workspace repository: a landing
 * page listing every published plugin with its install spec, plus links to
 * the playable pages of detected game plugins.
 * @param {object} options
 * @param {string} options.owner
 * @param {string} options.repo
 * @param {string} options.description - repository description ('' when none)
 * @param {string | null} options.pagesUrl - the site URL, shown in the footer hint
 * @param {Array<{ dir: string, name: string, version: string, description: string, hasClient: boolean, gameHint: boolean, playable: boolean }>} options.plugins
 */
export function renderWorkspacePagesIndex(options) {
  const url = installUrl(options.owner, options.repo);
  const cards = options.plugins.map((plugin) => {
    const badges = [
      plugin.hasClient ? 'Web panel' : 'Host',
      plugin.gameHint ? 'Game' : null,
    ].filter((badge) => badge !== null).map((badge) => `<span class="badge">${escapeHtml(badge)}</span>`).join(' ');
    const playable = plugin.playable
      ? `<p><a href="./games/${escapeHtml(plugin.dir)}/index.html">▶ Play ${escapeHtml(plugin.name)} in the browser</a></p>`
      : '';
    return `<section class="card">
<h2>${escapeHtml(plugin.name)} <span class="muted">v${escapeHtml(plugin.version)}</span></h2>
<p>${badges}</p>
${plugin.description !== '' ? `<p>${escapeHtml(plugin.description)}</p>` : ''}
<p class="muted">Workspace directory: <code>plugins/${escapeHtml(plugin.dir)}/</code></p>
<p>Install spec:</p>
<pre><code>${escapeHtml(installSpec(options.owner, options.repo, plugin.dir))}</code></pre>
${playable}
<p><a href="${escapeHtml(treeUrl(options.owner, options.repo, 'main', plugin.dir))}" target="_blank" rel="noopener">Browse the source ↗</a></p>
</section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.owner)}/${escapeHtml(options.repo)} — DeepSeek Harness plugins</title>
<meta name="description" content="${escapeHtml(options.description)}">
<style>
:root {
  color-scheme: light dark;
  --bg: #f6f7f9;
  --card: #ffffff;
  --fg: #1c2024;
  --muted: #57606a;
  --line: #d0d7de;
  --accent: #5b4bce;
  --code-bg: #eff2f5;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0d1117;
    --card: #161b22;
    --fg: #e6edf3;
    --muted: #8b949e;
    --line: #30363d;
    --accent: #a99df2;
    --code-bg: #21262d;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  line-height: 1.6;
}
main { max-width: 720px; margin: 0 auto; padding: 40px 20px 64px; }
h1 { margin: 0 0 4px; font-size: 26px; line-height: 1.25; }
.tagline { margin: 6px 0 0; color: var(--muted); }
.card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 20px 22px;
  margin: 18px 0;
}
.card h2 { margin: 0 0 10px; font-size: 17px; }
.card p { margin: 8px 0; }
ol { margin: 8px 0; padding-left: 22px; }
pre {
  background: var(--code-bg);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 12px 14px;
  overflow-x: auto;
  margin: 10px 0;
}
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13.5px; }
p code { background: var(--code-bg); border-radius: 4px; padding: 1px 5px; }
a { color: var(--accent); }
.muted { color: var(--muted); }
.badge {
  display: inline-block;
  background: var(--code-bg);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 1px 10px;
  font-size: 12px;
  color: var(--muted);
}
footer { margin-top: 28px; color: var(--muted); font-size: 13px; }
</style>
</head>
<body>
<main>
<h1>${escapeHtml(options.owner)}/${escapeHtml(options.repo)}</h1>
${options.description !== '' ? `<p class="tagline">${escapeHtml(options.description)}</p>` : ''}
<section class="card">
<h2>DeepSeek Harness plugin workspace</h2>
<p>This repository is an official pnpm workspace of DeepSeek Harness plugin bundles. Every folder under <code>plugins/</code> is one installable plugin.</p>
</section>
<section class="card">
<h2>Install a plugin with DeepSeek Harness</h2>
<ol>
<li>Open DeepSeek Harness and go to <strong>Plugins</strong> (the Plugin Manager).</li>
<li>Choose <strong>Add plugin</strong> and paste the install spec shown under each plugin below — the repository URL with its <code>#path:</code> subdirectory.</li>
</ol>
<p class="muted">The repository itself: <a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(url)}</a></p>
</section>
${cards}
<footer>Published with the DeepSeek Harness plugin-publisher-v2 plugin.${options.pagesUrl !== null && options.pagesUrl !== '' ? ` The first Pages build can take a few minutes.` : ''}</footer>
</main>
</body>
</html>
`;
}
