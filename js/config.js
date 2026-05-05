const CONFIG = {
    PLATFORMS: {
        all: {
            id: 'all',
            name: '全部热搜',
            icon: '🌐',
            color: '#8b5cf6',
            gradient: 'linear-gradient(135deg, #8b5cf6, #a78bfa)'
        },
        weibo: {
            id: 'weibo',
            name: '微博',
            icon: '🔥',
            color: '#ff4757',
            gradient: 'linear-gradient(135deg, #ff4757, #ff6b81)',
            api: 'https://api.qqsuu.cn/api/dm-weibohot',
            mockFile: 'data/mock_weibo.json'
        },
        zhihu: {
            id: 'zhihu',
            name: '知乎',
            icon: '💡',
            color: '#0084ff',
            gradient: 'linear-gradient(135deg, #0084ff, #00b4d8)',
            tophubId: 'mproPpoq6O',
            mockFile: 'data/mock_zhihu.json'
        },
        xiaohongshu: {
            id: 'xiaohongshu',
            name: '小红书',
            icon: '📕',
            color: '#ff2442',
            gradient: 'linear-gradient(135deg, #ff2442, #ff6b81)',
            tophubId: 'ltLRQMBQX0',
            mockFile: 'data/mock_xiaohongshu.json'
        },
        bilibili: {
            id: 'bilibili',
            name: 'B站',
            icon: '📺',
            color: '#00d1f1',
            gradient: 'linear-gradient(135deg, #00d1f1, #00b4d8)',
            api: 'https://api.bilibili.com/x/web-interface/search/square?limit=50',
            mockFile: 'data/mock_bilibili.json'
        }
    },

    // 自动刷新间隔（毫秒）
    REFRESH_INTERVAL: 5 * 60 * 1000,

    // 每个平台展示条数
    ITEMS_PER_PAGE: 50,

    // localStorage缓存key前缀
    CACHE_PREFIX: 'hot_trending_',

    // 缓存有效期（毫秒）
    CACHE_TTL: 5 * 60 * 1000,

    // CORS代理列表（按优先级排序）
    CORS_PROXIES: [
        (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
        (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
        (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`
    ],

    // tophub.today基础URL
    TOPHUB_BASE: 'https://tophub.today/n/',

    // 标签类型映射
    TAG_TYPES: {
        '爆': 'boil',
        '热': 'hot',
        '新': 'new',
        '荐': 'rec',
        '沸': 'fever'
    }
};
