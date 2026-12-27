// Plugin publisher v2 — Client half: the browser panel that drives the flow.
//
// A left-nav entry (sidebar.panellist, order 16) plus a main-area panel
// page. The panel stages the publish flow in four steps — pick one or more
// local plugin folders (with live per-folder compliance checking), connect a
// GitHub account (short-lived PAT or device flow), configure the workspace
// repository, and publish. All selected folders go into ONE repository laid
// out as an official pnpm workspace:
//
//   <owner>-dsh-plugins/
//   ├── pnpm-workspace.yaml
//   └── plugins/<folder>/ ...
//
// All GitHub and filesystem work happens on the Host through the
// /api/plugin-publisher-v2.rpc route registered by index.js; this module
// only renders and calls it.
window.__ModuleLoader__.load({
  id: '@local/plugin-publisher-v2',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect } = React;

    const NS = 'plugin-publisher-v2.panel';
    const PANEL_ID = 'plugin-publisher-v2';
    const RPC_PATH = '/api/plugin-publisher-v2.rpc';

    // Locale dictionaries. The browser locale package falls back to `en`
    // when a translation is missing.
    const DICTS = {
      en: {
        'panel.label': 'Publish v2',
        title: 'Publish plugins to GitHub (v2)',
        subtitle: 'Select one or more local plugin folders and publish them together into one GitHub repository laid out as an official pnpm workspace. Each plugin installs with the repository URL plus its #path: subdirectory.',
        source_heading: '1 · Plugin folders',
        source_path: 'Folder path',
        source_placeholder: '/absolute/path/to/plugin',
        source_browse: 'Browse…',
        source_scan: 'Scan',
        source_add: 'Add',
        source_no_roots: 'No scan roots configured. Enter a path or browse.',
        source_scan_empty: 'No plugin folders found under this root.',
        source_truncated: 'Showing the first {count} entries.',
        scan_col_name: 'Name',
        scan_col_package: 'Package',
        scan_col_bundle: 'Bundle',
        scan_col_game: 'Game',
        scan_select_all: 'Select all',
        scan_select_row: 'Select',
        scan_bundle_is: 'Is a DeepSeek Harness bundle',
        source_use: 'Add this folder',
        source_up: 'Up one level',
        source_empty: 'No subfolders here.',
        source_close: 'Close',
        source_loading: 'Loading…',
        source_selected: 'Selected plugins ({count})',
        source_remove: 'Remove',
        source_already: 'This folder is already selected.',
        source_need_folder: 'Add at least one plugin folder.',
        inspect_checking: 'Checking the folder…',
        inspect_ok: 'The folder complies with the DeepSeek Harness bundle conventions.',
        inspect_errors: 'Problems to fix',
        inspect_warnings: 'Warnings',
        inspect_name: 'Name',
        inspect_version: 'Version',
        inspect_kind: 'Kind',
        inspect_kind_host: 'Host bundle',
        inspect_kind_web: 'Web panel bundle',
        inspect_files: 'Files',
        inspect_files_value: '{count} files · {size}',
        inspect_skipped: '{count} files skipped (not listed in "files" or too large).',
        inspect_game: 'Detected as a game',
        github_heading: '2 · GitHub account',
        github_pat: 'Short-lived PAT',
        github_device: 'Device flow',
        github_pat_placeholder: 'Paste a personal access token',
        github_pat_hint: 'A classic token with the "repo" scope is the most reliable. The token stays in the Host process memory only — it is never stored or logged.',
        github_connect: 'Connect',
        github_connecting: 'Verifying…',
        github_account: 'Account',
        github_kind_fine_grained: 'Fine-grained PAT',
        github_kind_classic: 'Classic PAT',
        github_kind_oauth: 'OAuth token',
        github_scopes: 'Scopes',
        github_disconnect: 'Disconnect',
        github_device_not_configured: 'Device flow is not configured. Set deviceFlowClientId in the plugin config to your OAuth App client id, or use a PAT.',
        github_device_start: 'Start device flow',
        github_device_enter: 'Enter this code at',
        github_device_waiting: 'Waiting for authorization… open the link above and enter the code.',
        github_device_slow_down: 'GitHub asked to slow down; polling slower now.',
        github_device_expired: 'The code expired. Start the device flow again.',
        github_device_denied: 'Authorization was declined.',
        github_device_error: 'Device flow error',
        github_device_cancel: 'Cancel',
        repo_heading: '3 · Repository',
        repo_name: 'Repository name',
        repo_default_name: 'Default: {name}',
        repo_owner: 'Owner',
        repo_owner_hint: 'Leave empty to use the connected account.',
        repo_description: 'Description',
        repo_visibility: 'Visibility',
        repo_public: 'Public',
        repo_private: 'Private',
        repo_license: 'License',
        repo_license_none: 'None',
        repo_branch: 'Branch',
        repo_pages: 'Publish a GitHub Pages showcase',
        repo_pages_hint: 'Publishes docs/ as a GitHub Pages site: a workspace index listing every plugin, plus a playable page for every detected game plugin.',
        repo_update: 'Force update an existing repository',
        repo_update_hint: 'When the repository already has commits, refresh it in place with these plugins instead of failing. Changed and new files are pushed; extra repository files are kept.',
        repo_readme: 'Generate README.md',
        repo_readme_hint: 'Generates the workspace README with install instructions for every plugin.',
        repo_gitignore: 'Include .gitignore',
        publish_heading: '4 · Publish',
        publish_button: 'Create workspace repository and publish',
        publish_need_account: 'Connect a GitHub account first.',
        publish_need_form: 'Fill in the repository options first.',
        publish_phase_prepare: 'Preparing…',
        publish_phase_publish: 'Publishing…',
        publish_elapsed: 'Elapsed {s}s',
        publish_done: 'Published',
        publish_failed: 'Publish failed',
        publish_repo: 'Workspace repository',
        publish_commit: 'Commit',
        publish_files: 'Files',
        publish_pages: 'GitHub Pages',
        publish_pages_pending: 'The first Pages build can take a few minutes; the URL is already available.',
        publish_pages_error: 'Pages could not be enabled: {error}',
        publish_install: 'Install the plugins with DeepSeek Harness',
        publish_install_hint: 'Open Plugin Manager → Add plugin → paste a plugin\'s install spec (the repository URL with its #path: subdirectory). Anyone can install it this way.',
        publish_spec_copy: 'Copy spec',
        publish_copied: 'Copied',
        publish_again: 'Publish again',
        publish_open: 'Open on GitHub',
      },
      zh: {
        'panel.label': '发布 v2',
        title: '发布插件到 GitHub（v2）',
        subtitle: '选择一个或多个本地插件文件夹，把它们一起发布到一个 GitHub 仓库，仓库采用官方 pnpm workspace 布局。每个插件用仓库 URL 加 #path: 子目录安装。',
        source_heading: '1 · 插件文件夹',
        source_path: '文件夹路径',
        source_placeholder: '插件文件夹的绝对路径',
        source_browse: '浏览…',
        source_scan: '扫描',
        source_add: '添加',
        source_no_roots: '未配置扫描目录。可输入路径或浏览。',
        source_scan_empty: '该目录下没有找到插件文件夹。',
        source_truncated: '仅显示前 {count} 项。',
        scan_col_name: '名称',
        scan_col_package: '包名',
        scan_col_bundle: '插件包',
        scan_col_game: '游戏',
        scan_select_all: '全选',
        scan_select_row: '选择',
        scan_bundle_is: '是否为 DeepSeek Harness 插件包',
        source_use: '添加此文件夹',
        source_up: '上级目录',
        source_empty: '这里没有子文件夹。',
        source_close: '关闭',
        source_loading: '正在加载…',
        source_selected: '已选插件（{count}）',
        source_remove: '移除',
        source_already: '该文件夹已被选择。',
        source_need_folder: '请至少添加一个插件文件夹。',
        inspect_checking: '正在检查文件夹…',
        inspect_ok: '该文件夹符合 DeepSeek Harness 插件包规范。',
        inspect_errors: '需要解决的问题',
        inspect_warnings: '警告',
        inspect_name: '名称',
        inspect_version: '版本',
        inspect_kind: '类型',
        inspect_kind_host: 'Host 插件包',
        inspect_kind_web: 'Web 面板插件包',
        inspect_files: '文件',
        inspect_files_value: '{count} 个文件 · {size}',
        inspect_skipped: '{count} 个文件被跳过（未列入 "files" 或过大）。',
        inspect_game: '检测为游戏',
        github_heading: '2 · GitHub 账户',
        github_pat: '短期 PAT',
        github_device: '设备流程',
        github_pat_placeholder: '粘贴个人访问令牌',
        github_pat_hint: '带 "repo" 权限的经典令牌最可靠。令牌仅保存在 Host 进程内存中，绝不存储或记录日志。',
        github_connect: '连接',
        github_connecting: '正在验证…',
        github_account: '账户',
        github_kind_fine_grained: '细粒度 PAT',
        github_kind_classic: '经典 PAT',
        github_kind_oauth: 'OAuth 令牌',
        github_scopes: '权限范围',
        github_disconnect: '断开连接',
        github_device_not_configured: '设备流程未配置。请在插件配置中设置 deviceFlowClientId（你的 OAuth App client id），或改用 PAT。',
        github_device_start: '开始设备流程',
        github_device_enter: '访问以下地址并输入代码：',
        github_device_waiting: '等待授权…请打开上面的链接并输入代码。',
        github_device_slow_down: 'GitHub 要求放慢速度，已降低轮询频率。',
        github_device_expired: '代码已过期，请重新发起设备流程。',
        github_device_denied: '授权被拒绝。',
        github_device_error: '设备流程错误',
        github_device_cancel: '取消',
        repo_heading: '3 · 仓库',
        repo_name: '仓库名',
        repo_default_name: '默认：{name}',
        repo_owner: '所有者',
        repo_owner_hint: '留空则使用已连接的账户。',
        repo_description: '描述',
        repo_visibility: '可见性',
        repo_public: '公开',
        repo_private: '私有',
        repo_license: '许可证',
        repo_license_none: '无',
        repo_branch: '分支',
        repo_pages: '发布 GitHub Pages 展示页',
        repo_pages_hint: '将 docs/ 发布为 GitHub Pages 站点：workspace 索引列出所有插件，并为每个检测到的游戏插件提供可玩页面。',
        repo_update: '强制更新已有仓库',
        repo_update_hint: '当仓库已有提交时，用这些插件原地刷新而不是报错。变化和新增的文件会被推送，仓库中多出的文件会保留。',
        repo_readme: '生成 README.md',
        repo_readme_hint: '生成 workspace 的 README，包含每个插件的安装说明。',
        repo_gitignore: '包含 .gitignore',
        publish_heading: '4 · 发布',
        publish_button: '创建 workspace 仓库并发布',
        publish_need_account: '请先连接 GitHub 账户。',
        publish_need_form: '请先填写仓库选项。',
        publish_phase_prepare: '正在准备…',
        publish_phase_publish: '正在发布…',
        publish_elapsed: '已用时 {s} 秒',
        publish_done: '已发布',
        publish_failed: '发布失败',
        publish_repo: 'workspace 仓库',
        publish_commit: '提交',
        publish_files: '文件',
        publish_pages: 'GitHub Pages',
        publish_pages_pending: 'Pages 首次构建可能需要几分钟，网址已可用。',
        publish_pages_error: '无法启用 Pages：{error}',
        publish_install: '在 DeepSeek Harness 中安装插件',
        publish_install_hint: '打开插件管理器 → 添加插件 → 粘贴某个插件的安装命令（仓库 URL 加 #path: 子目录）。任何人都可以这样安装。',
        publish_spec_copy: '复制命令',
        publish_copied: '已复制',
        publish_again: '再次发布',
        publish_open: '在 GitHub 打开',
      },
    };

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    async function rpc(method, args) {
      try {
        const response = await fetch(RPC_PATH, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ method, args: args || {} }),
        });
        const data = await response.json().catch(() => null);
        if (data === null) return { ok: false, error: `the host responded with status ${response.status}` };
        return data;
      } catch (err) {
        return { ok: false, error: String((err && err.message) || err) };
      }
    }

    function formatBytes(bytes) {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function baseNameOf(path) {
      return path.replace(/[/\\]+$/, '').split(/[/\\]/).filter(Boolean).pop() || path;
    }

    // ------------------------------------------------------------------
    // Sidebar icon: two stacked plugin packages with an arrow rising out.
    // ------------------------------------------------------------------
    function PanelIcon(props) {
      const size = props && props.size ? props.size : 24;
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 64 64',
          'aria-hidden': true,
          style: { display: 'block', pointerEvents: 'none' },
        },
        h('rect', { x: 2, y: 2, width: 60, height: 60, rx: 14, fill: '#5b4bce' }),
        h('g', {
          stroke: '#ffffff',
          strokeWidth: 3.5,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          fill: 'none',
        },
          h('rect', { x: 10, y: 34, width: 20, height: 18, rx: 3 }),
          h('rect', { x: 20, y: 24, width: 20, height: 18, rx: 3, fill: '#5b4bce' }),
          h('path', { d: 'M44 52 V30' }),
          h('path', { d: 'M37 37 L44 30 L51 37' }),
        ),
        h('circle', { cx: 52, cy: 12, r: 2.5, fill: '#c9c2f5' }),
      );
    }

    // ------------------------------------------------------------------
    // Small building blocks
    // ------------------------------------------------------------------

    function Section(props) {
      return h(
        'section',
        { className: 'pp-section' },
        h('h2', null, props.title),
        props.children,
      );
    }

    function Field(props) {
      return h(
        'div',
        { className: 'pp-field' },
        h('label', { className: 'pp-label' }, props.label),
        props.children,
        props.hint ? h('div', { className: 'pp-hint' }, props.hint) : null,
      );
    }

    function CheckRow(props) {
      return h(
        'label',
        { className: 'pp-check' },
        h('input', {
          type: 'checkbox',
          checked: props.checked,
          disabled: props.disabled,
          onChange: (event) => props.onChange(event.target.checked),
        }),
        h('span', null, props.label),
      );
    }

    function Spinner() {
      return h('span', { className: 'pp-spinner', 'aria-hidden': true });
    }

    // ------------------------------------------------------------------
    // Folder browser modal
    // ------------------------------------------------------------------

    function BrowseModal(props) {
      const t = props.t;
      const [state, setState] = useState({ loading: true, path: props.startPath, parent: null, entries: [], error: null });

      const load = async (path) => {
        setState((prev) => ({ ...prev, loading: true, error: null }));
        const res = await rpc('list', { path });
        if (!res.ok) {
          setState((prev) => ({ ...prev, loading: false, error: res.error }));
          return;
        }
        setState({ loading: false, path: res.path, parent: res.parent, entries: res.entries, error: null });
      };

      useEffect(() => {
        load(props.startPath);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      return h(
        'div',
        { className: 'pp-modal-backdrop', onClick: props.onClose },
        h(
          'div',
          { className: 'pp-modal', onClick: (event) => event.stopPropagation() },
          h(
            'div',
            { className: 'pp-modal-head' },
            h('strong', null, t('source_browse')),
            h('button', { className: 'pp-btn', onClick: props.onClose }, t('source_close')),
          ),
          h(
            'div',
            { className: 'pp-modal-path' },
            state.parent !== null
              ? h('button', { className: 'pp-btn small', onClick: () => load(state.parent) }, '↰ ', t('source_up'))
              : null,
            h('code', null, state.path),
          ),
          h(
            'div',
            { className: 'pp-modal-body' },
            state.loading
              ? h('div', { className: 'pp-modal-status' }, h(Spinner), ' ', t('source_loading'))
              : state.error !== null
                ? h('div', { className: 'pp-modal-status pp-error' }, state.error)
                : state.entries.length === 0
                  ? h('div', { className: 'pp-modal-status' }, t('source_empty'))
                  : state.entries.map((entry) =>
                      h(
                        'div',
                        { key: entry.path, className: 'pp-entry', onClick: () => load(entry.path) },
                        h('span', { className: 'pp-entry-icon', 'aria-hidden': true }, '📁'),
                        h('span', null, entry.name),
                        entry.symlink ? h('span', { className: 'pp-badge' }, '→') : null,
                      ),
                    ),
            ),
          h(
            'div',
            { className: 'pp-modal-foot' },
            h(
              'button',
              { className: 'pp-btn primary', onClick: () => props.onPick(state.path) },
              t('source_use'),
            ),
          ),
        ),
      );
    }

    // ------------------------------------------------------------------
    // Compliance card
    // ------------------------------------------------------------------

    function InspectionCard(props) {
      const t = props.t;
      const report = props.report;
      if (props.loading) {
        return h('div', { className: 'pp-inspect' }, h(Spinner), ' ', t('inspect_checking'));
      }
      if (report === null) return null;
      if (!report.ok) {
        return h(
          'div',
          { className: 'pp-inspect' },
          h('div', { className: 'pp-subhead pp-error' }, t('inspect_errors')),
          h('ul', { className: 'pp-list pp-error' }, report.errors.map((error, index) => h('li', { key: index }, error))),
        );
      }
      const meta = report.meta;
      const files = report.files;
      return h(
        'div',
        { className: 'pp-inspect' },
        h('div', { className: 'pp-ok' }, '✓ ', t('inspect_ok')),
        h(
          'div',
          { className: 'pp-meta' },
          h('span', null, `${t('inspect_name')}: `, h('code', null, meta.name)),
          h('span', null, `${t('inspect_version')}: `, h('code', null, meta.version)),
          h('span', null, `${t('inspect_kind')}: `, meta.hasClient ? t('inspect_kind_web') : t('inspect_kind_host')),
          files !== null
            ? h('span', null, `${t('inspect_files')}: `, t('inspect_files_value', { count: String(files.count), size: formatBytes(files.bytes) }))
            : null,
          meta.gameHint ? h('span', { className: 'pp-badge' }, t('inspect_game')) : null,
        ),
        files !== null && files.skipped.length > 0
          ? h('div', { className: 'pp-hint' }, t('inspect_skipped', { count: String(files.skipped.length) }))
          : null,
        report.warnings.length > 0
          ? h(
              'div',
              null,
              h('div', { className: 'pp-subhead pp-warn' }, t('inspect_warnings')),
              h('ul', { className: 'pp-list pp-warn' }, report.warnings.map((warning, index) => h('li', { key: index }, warning))),
            )
          : null,
      );
    }

    // ------------------------------------------------------------------
    // The panel
    // ------------------------------------------------------------------

    function PublisherPanel(props) {
      const t = props.t;
      const [config, setConfig] = useState(null);
      const [pathInput, setPathInput] = useState('');
      const [paths, setPaths] = useState([]);
      const [reports, setReports] = useState({});
      const [focus, setFocus] = useState(null);
      const [addHint, setAddHint] = useState(null);
      const [scan, setScan] = useState(null);
      const [scanLoading, setScanLoading] = useState(false);
      const [browseOpen, setBrowseOpen] = useState(false);
      const [authMethod, setAuthMethod] = useState('pat');
      const [pat, setPat] = useState('');
      const [connecting, setConnecting] = useState(false);
      const [account, setAccount] = useState(null);
      const [device, setDevice] = useState(null);
      const [form, setForm] = useState(null);
      const [publish, setPublish] = useState({ phase: 'idle' });
      const [elapsed, setElapsed] = useState(0);
      const [copiedKey, setCopiedKey] = useState(null);

      // Initial load: panel configuration and any remembered account.
      useEffect(() => {
        (async () => {
          const cfg = await rpc('config');
          if (cfg.ok) setConfig(cfg.config);
          const acc = await rpc('account');
          if (acc.ok && acc.account !== null) {
            setAccount({ account: acc.account, kind: acc.kind, scopes: acc.scopes, warnings: acc.warnings });
          }
        })();
      }, []);

      // Debounced compliance preview of the typed path (before it is added).
      useEffect(() => {
        const path = pathInput.trim();
        if (!path.startsWith('/')) {
          setFocus(null);
          return undefined;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
          const res = await rpc('inspect', { path });
          if (cancelled) return;
          setReports((prev) => ({
            ...prev,
            [path]: { loading: false, report: res.ok ? res.report : { ok: false, errors: [res.error], warnings: [], meta: null, suggestion: null, files: null } },
          }));
          setFocus(path);
        }, 350);
        return () => {
          cancelled = true;
          clearTimeout(timer);
        };
      }, [pathInput]);

      // Device-flow polling: the panel drives the cadence so it can show
      // progress and honor GitHub's slow_down hint.
      useEffect(() => {
        if (device === null || (device.status !== 'pending' && device.status !== 'slow_down')) return undefined;
        const timer = setTimeout(async () => {
          const res = await rpc('devicePoll');
          if (!res.ok) {
            setDevice((prev) => (prev === null ? prev : { ...prev, status: 'error', message: res.error }));
            return;
          }
          if (res.status === 'authorized') {
            setAccount({ account: res.account, kind: res.kind, scopes: res.scopes, warnings: res.warnings });
            setDevice(null);
            return;
          }
          if (res.status === 'pending') {
            setDevice((prev) => (prev === null ? prev : { ...prev }));
            return;
          }
          if (res.status === 'slow_down') {
            setDevice((prev) => (prev === null ? prev : { ...prev, interval: prev.interval + 5 }));
            return;
          }
          setDevice((prev) => (prev === null ? prev : { ...prev, status: res.status, message: res.message }));
        }, (device.interval || 5) * 1000);
        return () => clearTimeout(timer);
      }, [device]);

      // Elapsed-time ticker while a publish is running.
      useEffect(() => {
        if (publish.phase !== 'prepare' && publish.phase !== 'publish') return undefined;
        const startedAt = publish.startedAt;
        setElapsed(0);
        const timer = setInterval(() => setElapsed(Math.round((Date.now() - startedAt) / 1000)), 500);
        return () => clearInterval(timer);
      }, [publish.phase, publish.startedAt]);

      const inspectPath = async (path) => {
        setReports((prev) => ({ ...prev, [path]: { loading: true, report: null } }));
        const res = await rpc('inspect', { path });
        setReports((prev) => ({
          ...prev,
          [path]: { loading: false, report: res.ok ? res.report : { ok: false, errors: [res.error], warnings: [], meta: null, suggestion: null, files: null } },
        }));
      };

      const seedForm = (report) => {
        setForm((prev) => {
          if (prev !== null) return prev;
          return {
            repo: '',
            owner: '',
            description: report !== null && report.meta !== null ? report.meta.description : '',
            isPrivate: false,
            license: 'none',
            branch: config !== null ? config.defaultBranch : '',
            pages: false,
            readme: true,
            gitignore: true,
            update: false,
          };
        });
      };

      const addPath = (path) => {
        const clean = path.trim();
        if (!clean.startsWith('/')) {
          setAddHint(t('source_placeholder'));
          return;
        }
        if (paths.includes(clean)) {
          setAddHint(t('source_already'));
          return;
        }
        setAddHint(null);
        setPaths((prev) => [...prev, clean]);
        setFocus(clean);
        setBrowseOpen(false);
        const existing = reports[clean];
        if (existing === undefined || existing.report === null) {
          inspectPath(clean);
        }
        seedForm(existing !== undefined ? existing.report : null);
      };

      const removePath = (path) => {
        setPaths((prev) => prev.filter((item) => item !== path));
        setFocus((prev) => (prev === path ? null : prev));
      };

      // Select-all for the scan table: checks add every scanned folder that
      // is not selected yet; unchecking removes every scanned folder.
      const toggleAllScan = () => {
        if (scan === null || scan.entries.length === 0) return;
        const allIn = scan.entries.every((entry) => paths.includes(entry.path));
        if (allIn) {
          scan.entries.forEach((entry) => removePath(entry.path));
          return;
        }
        const missing = scan.entries.map((entry) => entry.path).filter((path) => !paths.includes(path));
        if (missing.length === 0) return;
        setAddHint(null);
        setPaths((prev) => [...prev, ...missing]);
        setFocus(missing[0]);
        const first = reports[missing[0]];
        seedForm(first !== undefined ? first.report : null);
        // Every bulk-added folder needs its compliance check; leaving a
        // selected folder without a report entry would keep the "checking"
        // state and the publish gate waiting forever.
        missing.forEach((path) => {
          const entry = reports[path];
          if (entry === undefined || entry.report === null) inspectPath(path);
        });
      };

      const doScan = async () => {
        setScanLoading(true);
        const res = await rpc('scan', {});
        setScanLoading(false);
        if (res.ok) setScan(res);
        else setScan({ root: null, entries: [], truncated: false, hint: res.error });
      };

      const connectPat = async () => {
        setConnecting(true);
        const res = await rpc('connect', { token: pat });
        setConnecting(false);
        if (res.ok) {
          setAccount({ account: res.account, kind: res.kind, scopes: res.scopes, warnings: res.warnings });
          setPat('');
        } else {
          setAccount({ error: res.error });
        }
      };

      const disconnect = async () => {
        await rpc('disconnect');
        setAccount(null);
      };

      const startDevice = async () => {
        const res = await rpc('deviceStart');
        if (res.ok) {
          setDevice({
            userCode: res.userCode,
            verificationUri: res.verificationUri,
            interval: res.interval,
            status: 'pending',
          });
        } else {
          setDevice({ status: 'error', message: res.error });
        }
      };

      const cancelDevice = async () => {
        await rpc('deviceCancel');
        setDevice(null);
      };

      const repoArgs = () => ({
        paths,
        owner: form !== null && form.owner.trim() !== '' ? form.owner.trim() : undefined,
        repo: form !== null && form.repo.trim() !== '' ? form.repo.trim() : undefined,
        description: form !== null ? form.description.trim() : '',
        isPrivate: form !== null ? form.isPrivate : false,
        license: form !== null ? form.license : 'none',
        branch: form !== null && form.branch.trim() !== '' ? form.branch.trim() : undefined,
        pages: form !== null ? form.pages : false,
        readme: form !== null ? form.readme : true,
        gitignore: form !== null ? form.gitignore : true,
        update: form !== null ? form.update : false,
      });

      const accountReady = account !== null && account.account !== undefined && account.error === undefined;
      const foldersReady = paths.length > 0 && paths.every((path) => {
        const entry = reports[path];
        return entry !== undefined && !entry.loading && entry.report !== null && entry.report.ok;
      });
      const anyChecking = paths.some((path) => {
        const entry = reports[path];
        return entry === undefined || entry.loading;
      });
      const publishReady = foldersReady && accountReady && publish.phase !== 'prepare' && publish.phase !== 'publish';

      const doPublish = async () => {
        if (!publishReady) return;
        const startedAt = Date.now();
        setPublish({ phase: 'prepare', startedAt, error: null, result: null, plan: null, warnings: [] });
        try {
          const prep = await rpc('prepare', repoArgs());
          if (!prep.ok) throw new Error(prep.error);
          setPublish({ phase: 'publish', startedAt, error: null, result: null, plan: prep.plan, warnings: prep.warnings || [] });
          const res = await rpc('publish', repoArgs());
          if (!res.ok) throw new Error(res.error);
          setPublish({ phase: 'done', startedAt, result: res.result, plan: prep.plan, warnings: res.warnings || [], error: null });
        } catch (err) {
          setPublish((prev) => ({ ...prev, phase: 'error', error: String((err && err.message) || err) }));
        }
      };

      const copyText = async (key, text) => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const area = document.createElement('textarea');
          area.value = text;
          document.body.appendChild(area);
          area.select();
          document.execCommand('copy');
          area.remove();
        }
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 1500);
      };

      const kindLabel = (kind) => {
        if (kind === 'fine-grained') return t('github_kind_fine_grained');
        if (kind === 'classic') return t('github_kind_classic');
        return t('github_kind_oauth');
      };

      const deviceStatusText = () => {
        if (device === null) return '';
        if (device.status === 'pending') return t('github_device_waiting');
        if (device.status === 'slow_down') return t('github_device_slow_down');
        if (device.status === 'expired') return t('github_device_expired');
        if (device.status === 'denied') return t('github_device_denied');
        return `${t('github_device_error')}: ${device.message || ''}`;
      };

      const ownerForHint = form !== null && form.owner.trim() !== ''
        ? form.owner.trim()
        : accountReady
          ? account.account.login
          : '<owner>';
      const focusEntry = focus !== null ? reports[focus] : undefined;

      return h(
        'div',
        { className: 'pp-root' },
        h(
          'header',
          { className: 'pp-header' },
          h('h1', null, t('title')),
          h('p', null, t('subtitle')),
        ),

        // --- 1 · Plugin folders ------------------------------------------
        h(
          Section,
          { title: t('source_heading') },
          h(
            Field,
            { label: t('source_path') },
            h(
              'div',
              { className: 'pp-row' },
              h('input', {
                className: 'pp-input grow',
                value: pathInput,
                placeholder: t('source_placeholder'),
                spellCheck: false,
                onChange: (event) => setPathInput(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') addPath(event.target.value);
                },
              }),
              h('button', { className: 'pp-btn primary', onClick: () => addPath(pathInput), disabled: pathInput.trim() === '' }, t('source_add')),
              h('button', { className: 'pp-btn', onClick: () => setBrowseOpen(true) }, t('source_browse')),
              h('button', { className: 'pp-btn', onClick: doScan, disabled: scanLoading }, scanLoading ? h(Spinner) : t('source_scan')),
            ),
            addHint !== null ? h('div', { className: 'pp-hint pp-error' }, addHint) : null,
          ),
          scan !== null
            ? h(
                'div',
                { className: 'pp-scan' },
                scan.hint
                  ? h('div', { className: 'pp-hint' }, scan.hint)
                  : scan.entries.length === 0
                    ? h('div', { className: 'pp-hint' }, t('source_scan_empty'))
                    : h(
                        'table',
                        { className: 'pp-scan-table' },
                        h(
                          'thead',
                          null,
                          h(
                            'tr',
                            null,
                            h(
                              'th',
                              { className: 'pp-scan-check' },
                              h('input', {
                                type: 'checkbox',
                                checked: scan.entries.every((entry) => paths.includes(entry.path)),
                                ref: (el) => {
                                  if (el !== null) {
                                    const some = scan.entries.some((entry) => paths.includes(entry.path));
                                    const all = scan.entries.every((entry) => paths.includes(entry.path));
                                    el.indeterminate = some && !all;
                                  }
                                },
                                onChange: toggleAllScan,
                                'aria-label': t('scan_select_all'),
                              }),
                            ),
                            h('th', null, t('scan_col_name')),
                            h('th', null, t('scan_col_package')),
                            h('th', null, t('scan_col_bundle')),
                            h('th', null, t('scan_col_game')),
                          ),
                        ),
                        h(
                          'tbody',
                          null,
                          scan.entries.map((entry) =>
                            h(
                              'tr',
                              { key: entry.path, className: paths.includes(entry.path) ? 'selected' : null },
                              h(
                                'td',
                                { className: 'pp-scan-check' },
                                h('input', {
                                  type: 'checkbox',
                                  checked: paths.includes(entry.path),
                                  onChange: (event) => {
                                    if (event.target.checked) addPath(entry.path);
                                    else removePath(entry.path);
                                  },
                                  'aria-label': `${t('scan_select_row')} ${entry.name}`,
                                }),
                              ),
                              h(
                                'td',
                                null,
                                h('span', { className: 'pp-entry-name' }, entry.name),
                                entry.issue !== null ? h('div', { className: 'pp-hint' }, entry.issue) : null,
                              ),
                              h(
                                'td',
                                null,
                                entry.packageName !== null ? h('code', { className: 'pp-entry-pkg' }, entry.packageName) : null,
                              ),
                              h(
                                'td',
                                null,
                                h('input', {
                                  type: 'checkbox',
                                  checked: entry.bundle,
                                  disabled: true,
                                  'aria-label': t('scan_bundle_is'),
                                }),
                              ),
                              h('td', null, entry.gameHint ? h('span', { className: 'pp-badge' }, '🎮') : null),
                            ),
                          ),
                        ),
                      ),
                scan.truncated ? h('div', { className: 'pp-hint' }, t('source_truncated', { count: String(scan.entries.length) })) : null,
              )
            : null,
          config !== null && config.sourceRoots.length === 0 && scan === null
            ? h('div', { className: 'pp-hint' }, t('source_no_roots'))
            : null,
          paths.length > 0
            ? h(
                'div',
                null,
                h('div', { className: 'pp-subhead pp-margin' }, t('source_selected', { count: String(paths.length) })),
                h(
                  'div',
                  { className: 'pp-folder-list' },
                  paths.map((path) => {
                    const entry = reports[path];
                    const report = entry !== undefined ? entry.report : null;
                    return h(
                      'div',
                      {
                        key: path,
                        className: `pp-folder-row${focus === path ? ' focused' : ''}`,
                        onClick: () => setFocus(path),
                      },
                      h('span', { className: 'pp-entry-icon', 'aria-hidden': true }, '📦'),
                      h(
                        'div',
                        { className: 'pp-folder-info' },
                        h(
                          'div',
                          { className: 'pp-row' },
                          h('span', { className: 'pp-entry-name' }, baseNameOf(path)),
                          report !== null && report.ok ? h('code', { className: 'pp-entry-pkg' }, report.meta.name) : null,
                          report !== null && report.ok && report.meta.hasClient ? h('span', { className: 'pp-badge' }, t('inspect_kind_web')) : null,
                          report !== null && report.ok && !report.meta.hasClient ? h('span', { className: 'pp-badge' }, t('inspect_kind_host')) : null,
                          report !== null && report.ok && report.meta.gameHint ? h('span', { className: 'pp-badge' }, '🎮') : null,
                          entry !== undefined && entry.loading ? h(Spinner) : null,
                          report !== null && !report.ok ? h('span', { className: 'pp-badge pp-error' }, '✕') : null,
                        ),
                        h('div', { className: 'pp-folder-path' }, path),
                      ),
                      h(
                        'button',
                        {
                          className: 'pp-btn small danger',
                          onClick: (event) => {
                            event.stopPropagation();
                            removePath(path);
                          },
                        },
                        `✕ ${t('source_remove')}`,
                      ),
                    );
                  }),
                ),
              )
            : h('div', { className: 'pp-hint pp-margin' }, t('source_need_folder')),
          h(InspectionCard, { t, report: focusEntry !== undefined ? focusEntry.report : null, loading: focusEntry !== undefined && focusEntry.loading }),
        ),

        // --- 2 · GitHub account ------------------------------------------
        h(
          Section,
          { title: t('github_heading') },
          account !== null && account.account !== undefined
            ? h(
                'div',
                { className: 'pp-account' },
                h(
                  'div',
                  { className: 'pp-row' },
                  h('strong', null, `${t('github_account')}: ${account.account.login}`),
                  h('span', { className: 'pp-badge' }, kindLabel(account.kind)),
                  account.account.name !== account.account.login ? h('span', { className: 'pp-hint' }, account.account.name) : null,
                ),
                account.scopes.length > 0
                  ? h('div', { className: 'pp-row pp-scopes' },
                      account.scopes.map((scope) => h('code', { key: scope, className: 'pp-scope' }, scope)),
                      h('span', { className: 'pp-hint' }, t('github_scopes')),
                    )
                  : null,
                (account.warnings || []).map((warning, index) =>
                  h('div', { key: index, className: 'pp-hint pp-warn' }, warning),
                ),
                h('div', { className: 'pp-row' },
                  h('button', { className: 'pp-btn danger', onClick: disconnect }, t('github_disconnect')),
                ),
              )
            : h(
                'div',
                null,
                h(
                  'div',
                  { className: 'pp-tabs' },
                  h(
                    'button',
                    {
                      className: `pp-tab${authMethod === 'pat' ? ' active' : ''}`,
                      onClick: () => setAuthMethod('pat'),
                    },
                    t('github_pat'),
                  ),
                  h(
                    'button',
                    {
                      className: `pp-tab${authMethod === 'device' ? ' active' : ''}`,
                      onClick: () => setAuthMethod('device'),
                    },
                    t('github_device'),
                  ),
                ),
                authMethod === 'pat'
                  ? h(
                      Field,
                      { label: t('github_pat'), hint: t('github_pat_hint') },
                      h(
                        'div',
                        { className: 'pp-row' },
                        h('input', {
                          className: 'pp-input grow',
                          type: 'password',
                          value: pat,
                          placeholder: t('github_pat_placeholder'),
                          autoComplete: 'off',
                          spellCheck: false,
                          onChange: (event) => setPat(event.target.value),
                          onKeyDown: (event) => {
                            if (event.key === 'Enter' && pat.trim() !== '' && !connecting) connectPat();
                          },
                        }),
                        h(
                          'button',
                          {
                            className: 'pp-btn primary',
                            onClick: connectPat,
                            disabled: connecting || pat.trim() === '',
                          },
                          connecting ? h(React.Fragment, null, h(Spinner), ' ', t('github_connecting')) : t('github_connect'),
                        ),
                      ),
                      account !== null && account.error !== undefined
                        ? h('div', { className: 'pp-error pp-margin' }, account.error)
                        : null,
                    )
                  : config !== null && !config.deviceFlowConfigured
                    ? h('div', { className: 'pp-hint' }, t('github_device_not_configured'))
                    : device === null
                      ? h(
                          'div',
                          null,
                          h(
                            'button',
                            { className: 'pp-btn primary', onClick: startDevice },
                            t('github_device_start'),
                          ),
                        )
                      : h(
                          'div',
                          { className: 'pp-device' },
                          device.status === 'pending' || device.status === 'slow_down'
                            ? h(
                                'div',
                                null,
                                h('div', null, t('github_device_enter'), ' ', h('code', { className: 'pp-uri' }, device.verificationUri)),
                                h('div', { className: 'pp-code big' }, device.userCode),
                                h('div', { className: 'pp-row pp-margin' }, h(Spinner), ' ', h('span', { className: 'pp-hint' }, deviceStatusText())),
                                h('button', { className: 'pp-btn', onClick: cancelDevice }, t('github_device_cancel')),
                              )
                            : h(
                                'div',
                                null,
                                h('div', { className: device.status === 'expired' || device.status === 'denied' ? 'pp-hint' : 'pp-error' }, deviceStatusText()),
                                h(
                                  'button',
                                  { className: 'pp-btn', onClick: cancelDevice },
                                  t('source_close'),
                                ),
                              ),
                        ),
              ),
        ),

        // --- 3 · Repository ------------------------------------------------
        h(
          Section,
          { title: t('repo_heading') },
          form === null || paths.length === 0
            ? h('div', { className: 'pp-hint' }, t('source_need_folder'))
            : h(
                'div',
                { className: 'pp-grid' },
                h(Field, { label: t('repo_name'), hint: t('repo_default_name', { name: `${ownerForHint}-dsh-plugins` }) },
                  h('input', {
                    className: 'pp-input',
                    value: form.repo,
                    spellCheck: false,
                    onChange: (event) => setForm((prev) => ({ ...prev, repo: event.target.value })),
                  }),
                ),
                h(Field, { label: t('repo_owner'), hint: t('repo_owner_hint') },
                  h('input', {
                    className: 'pp-input',
                    value: form.owner,
                    placeholder: accountReady ? account.account.login : '',
                    spellCheck: false,
                    onChange: (event) => setForm((prev) => ({ ...prev, owner: event.target.value })),
                  }),
                ),
                h(Field, { label: t('repo_description') },
                  h('input', {
                    className: 'pp-input',
                    value: form.description,
                    maxLength: 300,
                    onChange: (event) => setForm((prev) => ({ ...prev, description: event.target.value })),
                  }),
                ),
                h(Field, { label: t('repo_visibility') },
                  h(
                    'select',
                    {
                      className: 'pp-select',
                      value: form.isPrivate ? 'private' : 'public',
                      onChange: (event) => setForm((prev) => ({ ...prev, isPrivate: event.target.value === 'private' })),
                    },
                    h('option', { value: 'public' }, t('repo_public')),
                    h('option', { value: 'private' }, t('repo_private')),
                  ),
                ),
                h(Field, { label: t('repo_license') },
                  h(
                    'select',
                    {
                      className: 'pp-select',
                      value: form.license,
                      onChange: (event) => setForm((prev) => ({ ...prev, license: event.target.value })),
                    },
                    h('option', { value: 'none' }, t('repo_license_none')),
                    h('option', { value: 'mit' }, 'MIT'),
                    h('option', { value: 'apache-2.0' }, 'Apache-2.0'),
                    h('option', { value: 'bsd-3-clause' }, 'BSD-3-Clause'),
                    h('option', { value: 'isc' }, 'ISC'),
                    h('option', { value: 'unlicense' }, 'The Unlicense'),
                  ),
                ),
                h(Field, { label: t('repo_branch') },
                  h('input', {
                    className: 'pp-input',
                    value: form.branch,
                    spellCheck: false,
                    onChange: (event) => setForm((prev) => ({ ...prev, branch: event.target.value })),
                  }),
                ),
                h(
                  'div',
                  { className: 'pp-checks' },
                  h(CheckRow, {
                    label: t('repo_pages'),
                    checked: form.pages,
                    onChange: (checked) => setForm((prev) => ({ ...prev, pages: checked })),
                  }),
                  form.pages ? h('div', { className: 'pp-hint pp-indent' }, t('repo_pages_hint')) : null,
                  h(CheckRow, {
                    label: t('repo_readme'),
                    checked: form.readme,
                    onChange: (checked) => setForm((prev) => ({ ...prev, readme: checked })),
                  }),
                  form.readme ? h('div', { className: 'pp-hint pp-indent' }, t('repo_readme_hint')) : null,
                  h(CheckRow, {
                    label: t('repo_gitignore'),
                    checked: form.gitignore,
                    onChange: (checked) => setForm((prev) => ({ ...prev, gitignore: checked })),
                  }),
                  h(CheckRow, {
                    label: t('repo_update'),
                    checked: form.update,
                    onChange: (checked) => setForm((prev) => ({ ...prev, update: checked })),
                  }),
                  form.update ? h('div', { className: 'pp-hint pp-indent' }, t('repo_update_hint')) : null,
                ),
              ),
        ),

        // --- 4 · Publish ---------------------------------------------------
        h(
          Section,
          { title: t('publish_heading') },
          publish.phase === 'idle' || publish.phase === 'done' || publish.phase === 'error'
            ? h(
                'div',
                null,
                h(
                  'div',
                  { className: 'pp-row' },
                  h(
                    'button',
                    { className: 'pp-btn primary', onClick: doPublish, disabled: !publishReady },
                    t('publish_button'),
                  ),
                  publish.phase === 'done'
                    ? h('button', { className: 'pp-btn', onClick: () => setPublish({ phase: 'idle' }) }, t('publish_again'))
                    : null,
                ),
                paths.length === 0 ? h('div', { className: 'pp-hint pp-margin' }, t('source_need_folder')) : null,
                paths.length > 0 && anyChecking ? h('div', { className: 'pp-hint pp-margin' }, t('inspect_checking')) : null,
                paths.length > 0 && !anyChecking && !foldersReady ? h('div', { className: 'pp-hint pp-margin' }, t('inspect_errors')) : null,
                foldersReady && !accountReady ? h('div', { className: 'pp-hint pp-margin' }, t('publish_need_account')) : null,
              )
            : h(
                'div',
                { className: 'pp-running' },
                h(Spinner),
                ' ',
                publish.phase === 'prepare' ? t('publish_phase_prepare') : t('publish_phase_publish'),
                ' · ',
                t('publish_elapsed', { s: String(elapsed) }),
                publish.plan !== null
                  ? h('div', { className: 'pp-hint pp-margin' },
                      `${publish.plan.plugins.length} plugins · ${publish.plan.files.length} files · ${formatBytes(publish.plan.totalBytes)}${
                        publish.plan.generated.length > 0 ? ` · ${publish.plan.generated.join(', ')}` : ''
                      }`)
                  : null,
              ),
          publish.phase === 'error'
            ? h(
                'div',
                { className: 'pp-error-card pp-margin' },
                h('strong', null, t('publish_failed')),
                h('div', null, publish.error),
              )
            : null,
          publish.phase === 'done' && publish.result !== null
            ? h(
                'div',
                { className: 'pp-result pp-margin' },
                h('div', { className: 'pp-ok' }, `✓ ${t('publish_done')}`),
                h(
                  'div',
                  { className: 'pp-meta' },
                  h('span', null, `${t('publish_repo')}: `, h('a', { href: publish.result.repo.url, target: '_blank', rel: 'noreferrer' }, publish.result.repo.url)),
                  h('span', null, `${t('publish_commit')}: `, h('code', null, publish.result.commit.sha.slice(0, 7))),
                  h('span', null, `${t('publish_files')}: `, String(publish.result.files)),
                  h('span', null, `${t('inspect_name')}: `, String(publish.result.plugins.length)),
                ),
                publish.result.pages !== null && publish.result.pages !== undefined
                  ? publish.result.pages.error !== undefined
                    ? h('div', { className: 'pp-hint pp-warn' }, t('publish_pages_error', { error: publish.result.pages.error }))
                    : h(
                        'div',
                        null,
                        h('div', null,
                          `${t('publish_pages')}: `,
                          publish.result.pagesUrl !== null
                            ? h('a', { href: publish.result.pagesUrl, target: '_blank', rel: 'noreferrer' }, publish.result.pagesUrl)
                            : null,
                        ),
                        h('div', { className: 'pp-hint' }, t('publish_pages_pending')),
                      )
                  : null,
                h(
                  'div',
                  { className: 'pp-install' },
                  h('div', { className: 'pp-subhead' }, t('publish_install')),
                  h('div', { className: 'pp-hint' }, t('publish_install_hint')),
                  publish.result.plugins.map((plugin) =>
                    h(
                      'div',
                      { key: plugin.dir, className: 'pp-row pp-margin' },
                      h('code', { className: 'pp-code grow' }, plugin.installSpec),
                      h(
                        'button',
                        { className: 'pp-btn', onClick: () => copyText(plugin.installSpec, plugin.installSpec) },
                        copiedKey === plugin.installSpec ? t('publish_copied') : t('publish_spec_copy'),
                      ),
                      h('a', { className: 'pp-btn', href: plugin.treeUrl, target: '_blank', rel: 'noreferrer' }, `plugins/${plugin.dir}/`),
                    ),
                  ),
                  h(
                    'div',
                    { className: 'pp-row pp-margin' },
                    h('a', { className: 'pp-btn', href: publish.result.repo.url, target: '_blank', rel: 'noreferrer' }, t('publish_open')),
                  ),
                ),
                (publish.warnings || []).length > 0
                  ? h(
                      'div',
                      null,
                      h('div', { className: 'pp-subhead pp-warn' }, t('inspect_warnings')),
                      h('ul', { className: 'pp-list pp-warn' }, publish.warnings.map((warning, index) => h('li', { key: index }, warning))),
                    )
                  : null,
              )
            : null,
          browseOpen
            ? h(BrowseModal, {
                t,
                startPath: pathInput.trim().startsWith('/') ? pathInput.trim() : (config !== null && config.sourceRoots.length > 0 ? config.sourceRoots[0] : '/'),
                onPick: addPath,
                onClose: () => setBrowseOpen(false),
              })
            : null,
        ),
      );
    }

    // ------------------------------------------------------------------
    // Styles: theme tokens only, so the panel follows the app theme.
    // The pp-* rules are shared with the v1 publisher panel and must stay
    // byte-identical there; v2-specific rules are appended at the end.
    // ------------------------------------------------------------------
    const CSS = `
.pp-root { display: flex; flex-direction: column; gap: 16px; height: 100%; overflow-y: auto; padding: 24px; box-sizing: border-box; color: var(--dsw-alias-label-primary); font-size: 14px; }
.pp-header h1 { font-size: 20px; margin: 0 0 4px; }
.pp-header p { margin: 0; color: var(--dsw-alias-label-secondary); }
.pp-section { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 16px 18px; }
.pp-section h2 { font-size: 15px; margin: 0 0 12px; }
.pp-field { margin-bottom: 12px; }
.pp-label { font-size: 12.5px; color: var(--dsw-alias-label-secondary); margin-bottom: 4px; display: block; }
.pp-hint { font-size: 12px; color: var(--dsw-alias-label-dimmed); margin-top: 4px; line-height: 1.5; }
.pp-indent { margin-left: 24px; }
.pp-margin { margin-top: 10px; }
.pp-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pp-input, .pp-select { background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); border-radius: 8px; padding: 7px 10px; font-size: 13.5px; outline: none; min-width: 120px; }
.pp-input:focus, .pp-select:focus { border-color: var(--dsw-alias-brand-primary); }
.pp-input.grow { flex: 1; min-width: 220px; }
.pp-btn { background: var(--dsw-alias-button-elevated-fill); color: var(--dsw-alias-label-primary); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 7px 14px; font-size: 13.5px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
.pp-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
.pp-btn.small { padding: 3px 8px; font-size: 12px; }
.pp-btn.primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-inverted); border-color: transparent; }
.pp-btn.primary:hover { filter: brightness(1.08); }
.pp-btn.primary:disabled { opacity: 0.45; cursor: not-allowed; }
.pp-btn.danger { color: var(--dsw-alias-state-error-primary); }
.pp-tabs { display: flex; gap: 6px; margin-bottom: 12px; }
.pp-tab { background: transparent; border: 1px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); border-radius: 8px; padding: 6px 12px; font-size: 13px; cursor: pointer; }
.pp-tab.active { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); }
.pp-check { display: flex; align-items: center; gap: 8px; margin: 6px 0; cursor: pointer; }
.pp-check input { accent-color: var(--dsw-alias-brand-primary); width: 15px; height: 15px; }
.pp-checks { display: flex; flex-direction: column; margin-top: 4px; }
.pp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0 16px; }
.pp-error { color: var(--dsw-alias-state-error-primary); font-size: 13px; }
.pp-warn { color: var(--dsw-alias-state-warn-primary); }
.pp-ok { color: var(--dsw-alias-state-success-primary); font-size: 13px; }
.pp-list { margin: 6px 0 0; padding-left: 18px; font-size: 12.5px; line-height: 1.6; }
.pp-subhead { font-size: 12.5px; font-weight: 600; margin-top: 10px; }
.pp-badge { background: var(--dsw-alias-bg-layer-3); border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; padding: 1px 8px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.pp-scope { background: var(--dsw-alias-bg-layer-3); border-radius: 4px; padding: 1px 6px; font-size: 11.5px; }
.pp-scopes { margin-top: 6px; }
.pp-account { display: flex; flex-direction: column; gap: 8px; }
.pp-inspect { margin-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.pp-meta { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.pp-meta code { background: var(--dsw-alias-bg-layer-3); border-radius: 4px; padding: 1px 5px; }
.pp-scan { margin-top: 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; max-height: 220px; overflow-y: auto; }
.pp-entry { padding: 7px 12px; cursor: pointer; display: flex; gap: 8px; align-items: center; font-size: 13px; }
.pp-entry:hover { background: var(--dsw-alias-interactive-bg-hover); }
.pp-entry-name { font-weight: 500; }
.pp-entry-pkg { font-size: 11.5px; color: var(--dsw-alias-label-dimmed); }
.pp-scan-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.pp-scan-table th { position: sticky; top: 0; z-index: 1; background: var(--dsw-alias-bg-layer-1); text-align: left; font-weight: 500; font-size: 12px; color: var(--dsw-alias-label-secondary); padding: 6px 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.pp-scan-table td { padding: 6px 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); vertical-align: top; }
.pp-scan-table tbody tr:last-child td { border-bottom: none; }
.pp-scan-table tbody tr:hover { background: var(--dsw-alias-interactive-bg-hover); }
.pp-scan-table tbody tr.selected { background: var(--dsw-alias-interactive-bg-hover); }
.pp-scan-check { width: 34px; text-align: center; vertical-align: middle; }
.pp-scan-table input[type='checkbox'] { cursor: pointer; accent-color: var(--dsw-alias-brand-primary); }
.pp-scan-table input[type='checkbox']:disabled { cursor: default; }
.pp-entry-icon { opacity: 0.8; }
.pp-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid var(--dsw-alias-border-l3); border-top-color: var(--dsw-alias-brand-primary); border-radius: 50%; animation: pp-spin 0.8s linear infinite; vertical-align: -2px; }
@keyframes pp-spin { to { transform: rotate(360deg); } }
.pp-device { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.pp-uri { background: var(--dsw-alias-bg-layer-3); border-radius: 4px; padding: 1px 6px; }
.pp-code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--dsw-alias-bg-layer-3); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 10px 12px; word-break: break-all; font-size: 13px; }
.pp-code.big { font-size: 22px; letter-spacing: 3px; font-weight: 600; }
.pp-code.grow { flex: 1; }
.pp-running { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pp-error-card { border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 8px; padding: 10px 14px; font-size: 13px; display: flex; flex-direction: column; gap: 4px; }
.pp-result { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
.pp-result a { color: var(--dsw-alias-link); }
.pp-install { border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; }
.pp-modal-backdrop { position: fixed; inset: 0; background: var(--dsw-alias-bg-mask-1); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.pp-modal { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; width: min(560px, 92vw); max-height: 70vh; display: flex; flex-direction: column; }
.pp-modal-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.pp-modal-path { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--dsw-alias-border-l1); font-size: 12.5px; }
.pp-modal-path code { color: var(--dsw-alias-label-secondary); word-break: break-all; }
.pp-modal-body { overflow-y: auto; flex: 1; }
.pp-modal-status { padding: 16px; color: var(--dsw-alias-label-secondary); font-size: 13px; display: flex; align-items: center; gap: 8px; }
.pp-modal-foot { display: flex; justify-content: flex-end; padding: 12px 16px; border-top: 1px solid var(--dsw-alias-border-l1); }
.pp-folder-list { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
.pp-folder-row { display: flex; gap: 10px; align-items: center; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 8px 12px; cursor: pointer; }
.pp-folder-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
.pp-folder-row.focused { border-color: var(--dsw-alias-brand-primary); }
.pp-folder-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pp-folder-path { font-size: 11.5px; color: var(--dsw-alias-label-dimmed); word-break: break-all; }
`;

    // ------------------------------------------------------------------
    // Plugin entry: locale dictionaries, sidebar entry, main panel.
    // ------------------------------------------------------------------
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, DICTS),
          'plugin-publisher-v2: dictionaries',
        );
        const t = ctx.locale.bind(NS);
        ctx.effect(
          () => {
            const existing = document.getElementById('plugin-publisher-v2-styles');
            if (existing !== null) existing.remove();
            const style = document.createElement('style');
            style.id = 'plugin-publisher-v2-styles';
            style.textContent = CSS;
            document.head.appendChild(style);
            return () => style.remove();
          },
          'plugin-publisher-v2: styles',
        );
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 16,
              locale: NS,
              label: () => t('panel.label'),
            },
            PanelIcon,
          ),
        );
        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: PANEL_ID,
              locale: NS,
              inject: () => ({ t }),
            },
            PublisherPanel,
          ),
        );
      },
    };
  },
});