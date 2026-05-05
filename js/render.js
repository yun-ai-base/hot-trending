/**
 * render.js — 渲染层
 * 依赖 CONFIG（config.js）
 */
const Render = {

    // ===== 侧边栏 =====
    renderSidebar(activeId, onSelect) {
        const sidebar = document.getElementById('sidebar');
        if (!sidebar) return;

        const platforms = Object.values(CONFIG.PLATFORMS);

        sidebar.innerHTML = `
            <div class="sidebar-header">
                <div class="logo-title">热搜聚合</div>
                <div class="logo-subtitle">多平台实时热点追踪</div>
            </div>
            <nav class="sidebar-nav">
                <div class="nav-label">平台</div>
                ${platforms.map(p => `
                    <div class="sidebar-item${p.id === activeId ? ' active' : ''}" data-platform="${p.id}">
                        <span class="sidebar-icon">${p.icon}</span>
                        <span class="sidebar-label">${p.name}</span>
                        <span class="sidebar-count" id="count-${p.id}"></span>
                    </div>
                `).join('')}
            </nav>
            <div class="sidebar-footer">
                <div class="auto-refresh-toggle">
                    <span>自动刷新</span>
                    <label class="toggle-switch">
                        <input type="checkbox" id="autoRefreshToggle" checked>
                        <span class="toggle-slider"></span>
                    </label>
                </div>
                <div class="update-time" id="sidebarTime">--</div>
            </div>
        `;

        sidebar.querySelectorAll('.sidebar-item').forEach(item => {
            item.addEventListener('click', () => onSelect(item.dataset.platform));
        });
    },

    // ===== 顶部平台切换胶囊 =====
    renderPlatformPills(activeId, onSelect) {
        const container = document.getElementById('platformPills');
        if (!container) return;

        const platforms = Object.values(CONFIG.PLATFORMS);
        container.innerHTML = platforms.map(p => `
            <button class="platform-pill${p.id === activeId ? ' active' : ''}" data-platform="${p.id}">
                ${p.icon} ${p.name}
            </button>
        `).join('');

        container.querySelectorAll('.platform-pill').forEach(btn => {
            btn.addEventListener('click', () => onSelect(btn.dataset.platform));
        });
    },

    // ===== 统计卡片 =====
    renderSummary(allData) {
        const row = document.getElementById('summaryRow');
        if (!row) return;

        const platforms = Object.values(CONFIG.PLATFORMS).filter(p => p.id !== 'all');

        row.innerHTML = platforms.map(p => {
            const data = allData[p.id];
            const items = (data && data.items) ? data.items : [];
            const count = items.length;
            const top = items[0] ? items[0].title : '暂无数据';
            return `
                <div class="summary-card" data-p="${p.id}">
                    <div class="summary-label">
                        <span class="s-icon">${p.icon}</span>
                        ${p.name}
                    </div>
                    <div class="summary-value">${count}</div>
                    <div class="summary-sub">${this._esc(top)}</div>
                </div>
            `;
        }).join('');

        // 侧边栏计数
        platforms.forEach(p => {
            const data = allData[p.id];
            const count = (data && data.items) ? data.items.length : 0;
            const el = document.getElementById('count-' + p.id);
            if (el) el.textContent = count || '';
        });
    },

    // ===== 列表头 =====
    updateListHeader(platformId, count) {
        const title = document.getElementById('listTitle');
        const countEl = document.getElementById('listCount');
        const p = CONFIG.PLATFORMS[platformId];
        if (title) title.textContent = p ? p.name + '热搜' : '热搜列表';
        if (countEl) countEl.textContent = count ? count + ' 条' : '';
    },

    // ===== 热搜列表 =====
    renderHotList(container, items, platformConfig, isAllView) {
        const el = typeof container === 'string' ? document.getElementById(container) : container;
        if (!el) return;

        el.innerHTML = '';

        if (!items || items.length === 0) {
            this.renderEmpty(el, platformConfig.name);
            return;
        }

        items.forEach((item, i) => {
            el.appendChild(this._hotItem(item, i + 1, platformConfig, isAllView));
        });
    },

    _hotItem(item, rank, platformConfig, isAllView) {
        const row = document.createElement('div');
        row.className = 'hot-item';
        row.style.animationDelay = `${rank * 20}ms`;

        // rank class
        let rc = 'rank';
        if (rank === 1) rc = 'rank rank-1';
        else if (rank === 2) rc = 'rank rank-2';
        else if (rank === 3) rc = 'rank rank-3';

        // tag
        let tagHTML = '';
        if (item.tag) {
            const tt = CONFIG.TAG_TYPES[item.tag] || 'hot';
            tagHTML = `<span class="hot-tag tag-${tt}">${item.tag}</span>`;
        }

        // platform badge (all view)
        let badgeHTML = '';
        if (isAllView && item.platform) {
            const pc = CONFIG.PLATFORMS[item.platform];
            if (pc) {
                badgeHTML = `<span class="platform-badge"><span class="badge-icon">${pc.icon}</span>${pc.name}</span>`;
            }
        }

        row.innerHTML = `
            <span class="${rc}">${rank}</span>
            <div class="hot-content">
                <span class="hot-title">${this._esc(item.title)}</span>
                ${tagHTML}
                ${badgeHTML}
            </div>
            <span class="hot-heat">${item.heat || '--'}</span>
        `;

        if (item.url) {
            const t = row.querySelector('.hot-title');
            t.style.cursor = 'pointer';
            t.addEventListener('click', e => {
                e.stopPropagation();
                window.open(item.url, '_blank');
            });
        }

        return row;
    },

    // ===== 全部视图 =====
    renderAllView(container, allData) {
        let merged = [];
        Object.keys(CONFIG.PLATFORMS).forEach(pid => {
            if (pid === 'all') return;
            const data = allData[pid];
            const items = (data && data.items) ? data.items : [];
            items.forEach(item => {
                merged.push({ ...item, platform: pid, heatRaw: item.heatRaw || 0 });
            });
        });
        merged.sort((a, b) => b.heatRaw - a.heatRaw);
        this.renderHotList(container, merged, CONFIG.PLATFORMS.all, true);
    },

    // ===== 状态 =====
    renderLoading(container) {
        const el = typeof container === 'string' ? document.getElementById(container) : container;
        if (!el) return;
        el.innerHTML = '<div class="loading"><div class="loading-spinner"></div><div class="loading-text">加载中</div></div>';
    },

    renderError(container, name, onRetry) {
        const el = typeof container === 'string' ? document.getElementById(container) : container;
        if (!el) return;
        el.innerHTML = `
            <div class="error">
                <div class="error-icon">!</div>
                <div class="error-message">${this._esc(name)}数据加载失败</div>
                <button class="error-retry">重试</button>
            </div>
        `;
        if (typeof onRetry === 'function') {
            el.querySelector('.error-retry').addEventListener('click', onRetry);
        }
    },

    renderEmpty(container, name) {
        const el = typeof container === 'string' ? document.getElementById(container) : container;
        if (!el) return;
        el.innerHTML = `
            <div class="empty">
                <div class="empty-icon">—</div>
                <div class="empty-text">暂无${this._esc(name || '该平台')}热搜数据</div>
            </div>
        `;
    },

    // ===== 时间 / 倒计时 =====
    updateTime(ts) {
        const t = this._fmtTime(ts);
        const a = document.getElementById('updateTime');
        const b = document.getElementById('sidebarTime');
        if (a) a.textContent = t;
        if (b) b.textContent = '更新 ' + t;
    },

    updateCountdown(sec) {
        const el = document.getElementById('countdown');
        if (!el) return;
        if (sec <= 0) { el.textContent = ''; return; }
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        el.textContent = `${m}:${String(s).padStart(2, '0')}`;
    },

    // ===== 刷新遮罩 =====
    showRefreshIndicator() {
        let ind = document.getElementById('refreshOverlay');
        if (!ind) {
            ind = document.createElement('div');
            ind.id = 'refreshOverlay';
            ind.style.cssText = 'position:fixed;top:0;left:var(--sidebar-w);right:0;bottom:0;background:rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;z-index:50;';
            ind.innerHTML = '<div class="loading" style="padding:20px"><div class="loading-spinner"></div></div>';
            document.body.appendChild(ind);
        }
        ind.style.display = 'flex';
    },

    hideRefreshIndicator() {
        const ind = document.getElementById('refreshOverlay');
        if (ind) ind.style.display = 'none';
    },

    // ===== 搜索过滤 =====
    filterItems(items, kw) {
        if (!kw || !kw.trim()) return items;
        const k = kw.trim().toLowerCase();
        return items.filter(i => i.title && i.title.toLowerCase().includes(k));
    },

    // ===== 工具 =====
    _esc(s) {
        if (!s) return '';
        const d = document.createElement('div');
        d.textContent = s;
        return d.innerHTML;
    },

    _fmtTime(ts) {
        const d = ts ? new Date(ts) : new Date();
        return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
    }
};
