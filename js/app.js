/**
 * app.js — 主应用
 * 依赖 CONFIG（config.js）、API（api.js）、Render（render.js）
 */
class HotTrendingApp {
    constructor() {
        this.currentPlatform = 'all';
        this.autoRefresh = true;
        this.refreshTimer = null;
        this.countdownTimer = null;
        this.countdownSeconds = 0;
        this.allData = {};
        this.searchKeyword = '';
    }

    async init() {
        Render.renderSidebar('all', id => this.switchPlatform(id));
        Render.renderPlatformPills('all', id => this.switchPlatform(id));
        this.bindEvents();
        await this.loadAllPlatforms();
        this.startAutoRefresh();
    }

    bindEvents() {
        document.getElementById('searchInput').addEventListener('input', e => {
            this.handleSearch(e.target.value);
        });

        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshData();
        });

        document.getElementById('sidebar').addEventListener('change', e => {
            if (e.target.id === 'autoRefreshToggle') {
                this.toggleAutoRefresh(e.target.checked);
            }
        });
    }

    async loadAllPlatforms() {
        const loader = document.getElementById('loadingIndicator');
        if (loader) loader.style.display = 'flex';

        this.allData = await API.loadAllPlatforms();

        if (loader) loader.style.display = 'none';

        this.renderCurrentView();
        Render.renderSummary(this.allData);
        Render.updateTime(new Date().toISOString());
    }

    switchPlatform(id) {
        this.currentPlatform = id;
        this.searchKeyword = '';
        document.getElementById('searchInput').value = '';

        Render.renderSidebar(id, pid => this.switchPlatform(pid));
        Render.renderPlatformPills(id, pid => this.switchPlatform(pid));
        this.renderCurrentView();
    }

    renderCurrentView() {
        const container = document.getElementById('hotList');
        const platform = CONFIG.PLATFORMS[this.currentPlatform];

        if (this.currentPlatform === 'all') {
            Render.renderAllView(container, this.allData);
            const total = Object.values(this.allData).reduce((sum, d) => sum + ((d && d.items) ? d.items.length : 0), 0);
            Render.updateListHeader('all', total);
        } else {
            const data = this.allData[this.currentPlatform];
            if (!data || data.status === 'error') {
                Render.renderError(container, platform.name, () => this.loadAllPlatforms());
                Render.updateListHeader(this.currentPlatform, 0);
            } else if (!data.items || data.items.length === 0) {
                Render.renderEmpty(container, platform.name);
                Render.updateListHeader(this.currentPlatform, 0);
            } else {
                let items = data.items;
                if (this.searchKeyword) {
                    items = Render.filterItems(items, this.searchKeyword);
                }
                Render.renderHotList(container, items, platform, false);
                Render.updateListHeader(this.currentPlatform, items.length);
            }
        }
    }

    startAutoRefresh() {
        this.stopAutoRefresh();
        this.countdownSeconds = Math.floor(CONFIG.REFRESH_INTERVAL / 1000);

        this.countdownTimer = setInterval(() => {
            this.countdownSeconds--;
            if (this.countdownSeconds <= 0) {
                this.countdownSeconds = Math.floor(CONFIG.REFRESH_INTERVAL / 1000);
            }
            Render.updateCountdown(this.countdownSeconds);
        }, 1000);

        this.refreshTimer = setInterval(() => {
            if (this.autoRefresh) {
                this.loadAllPlatforms();
                this.countdownSeconds = Math.floor(CONFIG.REFRESH_INTERVAL / 1000);
            }
        }, CONFIG.REFRESH_INTERVAL);
    }

    stopAutoRefresh() {
        if (this.refreshTimer) clearInterval(this.refreshTimer);
        if (this.countdownTimer) clearInterval(this.countdownTimer);
    }

    toggleAutoRefresh(enabled) {
        this.autoRefresh = enabled;
        if (enabled) {
            this.startAutoRefresh();
        } else {
            this.stopAutoRefresh();
            Render.updateCountdown(0);
        }
    }

    async refreshData() {
        Render.showRefreshIndicator();
        await this.loadAllPlatforms();
        Render.hideRefreshIndicator();
        this.countdownSeconds = Math.floor(CONFIG.REFRESH_INTERVAL / 1000);
    }

    handleSearch(kw) {
        this.searchKeyword = kw.trim();
        this.renderCurrentView();
    }
}

document.addEventListener('DOMContentLoaded', () => new HotTrendingApp().init());
