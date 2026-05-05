/**
 * api.js - 数据层：API调用、数据标准化和缓存
 * 依赖 config.js 中的 CONFIG 全局对象
 */

const API = {

    // ========== 1. 带CORS代理回退的fetch ==========

    /**
     * 带CORS代理回退的fetch请求
     * @param {string} url - 目标URL
     * @returns {Promise<Response>}
     */
    async fetchWithProxy(url) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        // 策略列表：先直连，再依次尝试代理
        const strategies = [
            () => fetch(url, { signal: controller.signal }),
            ...CONFIG.CORS_PROXIES.map(proxyFn => () => fetch(proxyFn(url), { signal: controller.signal }))
        ];

        let lastError;

        for (const strategy of strategies) {
            try {
                const response = await strategy();
                if (response.ok) {
                    clearTimeout(timeout);
                    return response;
                }
                lastError = new Error(`HTTP ${response.status}`);
            } catch (err) {
                lastError = err;
            }
        }

        clearTimeout(timeout);
        throw lastError || new Error('所有请求策略均失败');
    },

    // ========== 2. 主调度函数 ==========

    /**
     * 获取单个平台的热搜数据
     * @param {string} platformId - 平台标识
     * @returns {Promise<Object>} 标准化数据
     */
    async fetchPlatformData(platformId) {
        // 检查缓存
        const cached = this.getCachedData(platformId);
        if (cached) return cached;

        const platformConfig = CONFIG.PLATFORMS[platformId];
        if (!platformConfig) throw new Error(`未知平台: ${platformId}`);

        try {
            let data;

            if (platformConfig.api) {
                // weibo / bilibili: 调用API
                const response = await this.fetchWithProxy(platformConfig.api);
                const json = await response.json();

                if (platformId === 'weibo') {
                    data = this.parseWeiboData(json);
                } else if (platformId === 'bilibili') {
                    data = this.parseBilibiliData(json);
                }
            } else if (platformConfig.tophubId) {
                // zhihu / xiaohongshu: 从tophub解析
                const url = CONFIG.TOPHUB_BASE + platformConfig.tophubId;
                const response = await this.fetchWithProxy(url);
                const html = await response.text();
                data = this.parseTophubHtml(html, platformId);
            }

            if (!data || !data.items || data.items.length === 0) {
                throw new Error('解析结果为空');
            }

            // 写入缓存
            this.setCacheData(platformId, data);
            return data;

        } catch (err) {
            console.warn(`[${platformId}] 接口请求失败，降级使用mock数据:`, err.message);
            return await this.loadMockData(platformId);
        }
    },

    // ========== 3. 解析函数 ==========

    /**
     * 解析微博API响应
     * 格式: {code:200, msg:"success", data:{list:[{hotword, hotwordnum, hottag}]}}
     * @param {Object} json
     * @returns {Object} 标准化数据
     */
    parseWeiboData(json) {
        const list = json?.data?.list;
        if (!Array.isArray(list)) throw new Error('微博数据格式异常');

        const items = list.map((item, index) => {
            const heatRaw = parseInt(item.hotwordnum, 10) || 0;
            const tag = item.hottag || '';
            const tagType = CONFIG.TAG_TYPES[tag] || '';

            return {
                rank: index + 1,
                title: item.hotword || '',
                heat: this.formatHeat(heatRaw),
                heatRaw,
                url: `https://s.weibo.com/weibo?q=%23${encodeURIComponent(item.hotword)}%23`,
                tag,
                tagType,
                desc: item.category || ''
            };
        });

        return this.normalizeResponse('weibo', items);
    },

    /**
     * 解析B站API响应
     * 格式: {code:0, data:{trending:{list:[{keyword, show_name, heat_score, icon}]}}}
     * @param {Object} json
     * @returns {Object} 标准化数据
     */
    parseBilibiliData(json) {
        const list = json?.data?.trending?.list;
        if (!Array.isArray(list)) throw new Error('B站数据格式异常');

        const items = list.map((item, index) => {
            const heatRaw = parseInt(item.heat_score, 10) || 0;
            const iconLabel = item.icon ? item.icon.toString().trim() : '';
            const tag = CONFIG.TAG_TYPES[iconLabel] ? iconLabel : '';
            const tagType = CONFIG.TAG_TYPES[tag] || '';

            return {
                rank: index + 1,
                title: item.show_name || item.keyword || '',
                heat: this.formatHeat(heatRaw),
                heatRaw,
                url: `https://search.bilibili.com/all?keyword=${encodeURIComponent(item.keyword || item.show_name)}`,
                tag,
                tagType,
                desc: ''
            };
        });

        return this.normalizeResponse('bilibili', items);
    },

    /**
     * 解析tophub.today HTML页面
     * @param {string} html - 原始HTML字符串
     * @param {string} platformId - 平台标识
     * @returns {Object} 标准化数据
     */
    parseTophubHtml(html, platformId) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        const rows = doc.querySelectorAll('table.table-plate tr');
        const items = [];

        rows.forEach((row, index) => {
            const cells = row.querySelectorAll('td');
            if (cells.length < 2) return;

            // 标题：通常在第二个td中，含<a>链接
            const titleCell = cells[1];
            const link = titleCell.querySelector('a');
            const title = link ? link.textContent.trim() : titleCell.textContent.trim();
            if (!title) return;

            const href = link ? link.getAttribute('href') : '';
            const url = href ? (href.startsWith('http') ? href : 'https://tophub.today' + href) : '';

            // 热度：最后一个td中的数值
            const heatCell = cells[cells.length - 1];
            const heatText = heatCell.textContent.trim().replace(/,/g, '');
            const heatRaw = this.parseHeatRaw(heatText);

            // 标签检测：检查标题旁边是否有标签文字
            let tag = '';
            let tagType = '';
            const tagEl = titleCell.querySelector('.label, .tag, sup, .TopicHot-hot');
            if (tagEl) {
                const tagText = tagEl.textContent.trim();
                if (CONFIG.TAG_TYPES[tagText]) {
                    tag = tagText;
                    tagType = CONFIG.TAG_TYPES[tagText];
                }
            }

            items.push({
                rank: index + 1,
                title,
                heat: this.formatHeat(heatRaw),
                heatRaw,
                url,
                tag,
                tagType,
                desc: ''
            });
        });

        return this.normalizeResponse(platformId, items);
    },

    // ========== 4. 统一数据格式 ==========

    /**
     * 将items数组包装为标准化响应格式
     * @param {string} platformId
     * @param {Array} items
     * @returns {Object}
     */
    normalizeResponse(platformId, items) {
        const platformConfig = CONFIG.PLATFORMS[platformId];
        return {
            platform: platformId,
            platformName: platformConfig ? platformConfig.name : platformId,
            items: items.slice(0, CONFIG.ITEMS_PER_PAGE || 50),
            updateTime: new Date().toISOString(),
            status: 'success'
        };
    },

    // ========== 5. 缓存函数 ==========

    /**
     * 获取缓存数据
     * @param {string} platformId
     * @returns {Object|null}
     */
    getCachedData(platformId) {
        try {
            const key = CONFIG.CACHE_PREFIX + platformId;
            const raw = localStorage.getItem(key);
            if (!raw) return null;

            const cached = JSON.parse(raw);
            const now = Date.now();

            if (now - cached._timestamp > CONFIG.CACHE_TTL) {
                localStorage.removeItem(key);
                return null;
            }

            return cached._data;
        } catch {
            return null;
        }
    },

    /**
     * 写入缓存
     * @param {string} platformId
     * @param {Object} data
     */
    setCacheData(platformId, data) {
        try {
            const key = CONFIG.CACHE_PREFIX + platformId;
            const payload = {
                _timestamp: Date.now(),
                _data: data
            };
            localStorage.setItem(key, JSON.stringify(payload));
        } catch {
            // localStorage满了或不可用，静默忽略
        }
    },

    // ========== 6. Mock数据加载 ==========

    /**
     * 加载本地mock数据文件
     * @param {string} platformId
     * @returns {Promise<Object>}
     */
    async loadMockData(platformId) {
        const platformConfig = CONFIG.PLATFORMS[platformId];
        if (!platformConfig || !platformConfig.mockFile) {
            return this.normalizeResponse(platformId, []);
        }

        try {
            const response = await fetch(platformConfig.mockFile);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (err) {
            console.error(`[${platformId}] mock数据加载失败:`, err.message);
            return this.normalizeResponse(platformId, []);
        }
    },

    // ========== 7. 热度格式化 ==========

    /**
     * 将原始数字格式化为可读字符串
     * @param {number} num
     * @returns {string}
     */
    formatHeat(num) {
        if (typeof num !== 'number' || isNaN(num)) return '0';
        if (num < 10000) return num.toString();
        if (num < 100000000) return (num / 10000).toFixed(1).replace(/\.0$/, '') + '万';
        return (num / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    },

    // ========== 8. 并行加载所有平台 ==========

    /**
     * 并行加载所有平台热搜数据
     * @returns {Promise<Object>} {weibo, zhihu, xiaohongshu, bilibili}
     */
    async loadAllPlatforms() {
        const platformIds = ['weibo', 'zhihu', 'xiaohongshu', 'bilibili'];

        const results = await Promise.allSettled(
            platformIds.map(id => this.fetchPlatformData(id))
        );

        const output = {};
        platformIds.forEach((id, index) => {
            const result = results[index];
            if (result.status === 'fulfilled') {
                output[id] = result.value;
            } else {
                output[id] = this.normalizeResponse(id, []);
                console.warn(`[${id}] 加载失败:`, result.reason);
            }
        });

        return output;
    },

    // ========== 工具函数 ==========

    /**
     * 解析热度文本为数字
     * @param {string} text - 如 "1876万", "1.2亿", "9999"
     * @returns {number}
     */
    parseHeatRaw(text) {
        if (!text) return 0;
        text = text.toString().trim();

        if (text.includes('亿')) {
            return Math.round(parseFloat(text) * 100000000);
        }
        if (text.includes('万')) {
            return Math.round(parseFloat(text) * 10000);
        }
        return parseInt(text, 10) || 0;
    }
};
