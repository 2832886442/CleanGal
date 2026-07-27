<template>
  <div class="rating-page" @contextmenu="handleContextMenu" @click="closeContextMenu">
    <!-- Header -->
    <div class="rating-header">
      <div class="rating-title-row">
        <h2 class="rating-title">八维评分</h2>
        <button class="btn btn-primary btn-sm" @click="openPublishModal">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          发布评分
        </button>
      </div>
      <p class="rating-subtitle">对喜欢的游戏进行八维评分，记录你的游戏体验</p>
    </div>

    <!-- Rating List -->
    <div v-if="ratings.length === 0" class="rating-empty">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <polygon
          points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
      <h3>还没有评分</h3>
      <p>点击上方按钮发布你的第一个评分</p>
    </div>

    <template v-else>
      <!-- 排序栏 -->
      <div class="rating-sort-bar">
        <span class="rating-sort-label">共 {{ ratings.length }} 条评分</span>
        <div class="rating-sort-controls">
          <span class="rating-sort-title">排序：</span>
          <select v-model="sortBy" class="rating-sort-select">
            <option value="created-desc">最新添加</option>
            <option value="created-asc">最早添加</option>
            <option value="overall-desc">评分最高</option>
            <option value="overall-asc">评分最低</option>
            <option value="name-asc">名称 A-Z</option>
            <option value="name-desc">名称 Z-A</option>
          </select>
        </div>
      </div>

      <div class="rating-grid">
        <div v-for="rating in sortedRatings" :key="rating.id" class="rating-card" :data-rating-id="rating.id"
          @click="openDetail(rating)" @contextmenu.stop="handleContextMenu">
          <div class="rating-card-header">
            <RadarChart :rating="rating" :size="100" :readonly="true" labelClass="text-[10px]" />
            <div class="rating-card-score">
              <span class="rating-score-value">{{ rating.overall.toFixed(1) }}</span>
              <span class="rating-score-label">/ 10</span>
            </div>
          </div>
          <div class="rating-card-title">{{ rating.game_name }}</div>
          <div class="rating-card-meta">
            <span class="rating-chip" :class="getPlayStatusClass(rating.play_status)">
              {{ getPlayStatusLabel(rating.play_status) }}
            </span>
            <span class="rating-chip" :class="getSpoilerClass(rating.spoiler_level)">
              {{ getSpoilerLabel(rating.spoiler_level) }}
            </span>
          </div>
          <div v-if="rating.short_summary" class="rating-card-summary">
            {{ rating.short_summary }}
          </div>
          <div class="rating-card-footer">
            <span class="rating-card-date">{{ formatDate(rating.updated_at) }}</span>
            <button class="rating-card-delete" @click.stop="deleteRating(rating)" title="删除">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </template>

    <!-- Publish Modal -->
    <div v-if="showPublishModal" class="modal-overlay" @mousedown="publishModalMouseDownInside = false"
      @mouseup.self="handlePublishModalOverlayClick" @contextmenu.stop.prevent>
      <div class="modal-content modal-xl" @mousedown.stop="publishModalMouseDownInside = true">
        <div class="modal-header">
          <h3>{{ editingRating ? '编辑评分' : '发布评分' }}</h3>
          <button class="modal-close" @click="closePublishModal">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <!-- 游戏选择 -->
          <div class="form-group">
            <label>选择游戏</label>
            <div class="rating-game-select">
              <select v-model="publishForm.gameId" class="form-input" :disabled="editingRating">
                <option value="">请选择游戏...</option>
                <option v-for="game in allSelectableGames" :key="game.id" :value="game.id">{{ game.name }}</option>
              </select>
              <button class="btn btn-secondary btn-sm" @click="toggleBgmSearch" v-if="!editingRating">
                {{ showBgmSearch ? '收起搜索' : '搜索 Bangumi' }}
              </button>
            </div>
          </div>

          <!-- Bangumi 搜索区 -->
          <div v-if="showBgmSearch && !editingRating" class="rating-bgm-section">
            <div class="rating-bgm-search-bar">
              <input v-model="bgmKeyword" type="text" class="form-input" placeholder="在 Bangumi 搜索游戏..."
                @keydown.enter="handleBgmSearch" />
              <button class="btn btn-primary btn-sm" @click="handleBgmSearch" :disabled="bgmLoading">
                {{ bgmLoading ? '搜索中...' : '搜索' }}
              </button>
            </div>
            <div v-if="bgmResults.length > 0" class="rating-bgm-results">
              <div v-for="item in bgmResults" :key="item.id" class="rating-bgm-result-item"
                :class="{ 'rating-bgm-selecting': bgmSelectingId === item.id }">
                <img v-if="item.image" class="rating-bgm-result-cover" :src="item.image" alt="" loading="lazy" />
                <div class="rating-bgm-result-info">
                  <div class="rating-bgm-result-title">{{ item.name_cn || item.name }}</div>
                  <div v-if="item.name !== item.name_cn" class="rating-bgm-result-subtitle">{{ item.name }}</div>
                  <div class="rating-bgm-result-meta">
                    <span v-if="item.date">{{ item.date }}</span>
                    <span v-if="item.score > 0" style="color:#fbbf24">★ {{ item.score.toFixed(1) }}</span>
                  </div>
                </div>
                <button class="btn btn-primary btn-sm" @click="handleBgmSelect(item)"
                  :disabled="bgmSelectingId !== null">
                  {{ bgmSelectingId === item.id ? '添加中...' : '选择' }}
                </button>
              </div>
            </div>
            <div v-if="bgmResults.length === 0 && !bgmLoading && bgmSearched" class="rating-bgm-empty">
              未找到相关游戏
            </div>
          </div>

          <!-- 已选游戏封面预览 -->
          <div v-if="selectedGameCover" class="rating-selected-preview">
            <img :src="selectedGameCover" alt="" class="rating-selected-cover" />
            <span class="rating-selected-name">{{ publishForm.gameName }}</span>
          </div>

          <div class="rating-publish-layout">
            <!-- 雷达图预览 -->
            <div class="rating-radar-preview">
              <RadarChart :rating="previewRating" :size="200" :readonly="true" />
              <div class="rating-preview-score">
                <span class="rating-preview-score-value">{{ computedOverall.toFixed(1) }}</span>
                <span class="rating-preview-score-label">/ 10</span>
              </div>
              <span class="rating-preview-hint">综合评分（自动计算）</span>
            </div>

            <!-- 评分滑块 -->
            <div class="rating-sliders">
              <div v-for="dim in dimensions" :key="dim.key" class="rating-slider-item">
                <div class="rating-slider-label">
                  <span>{{ dim.label }}</span>
                  <span class="rating-slider-value">{{ publishForm[dim.key] }}</span>
                </div>
                <input type="range" :min="0" :max="10" :step="1" v-model.number="publishForm[dim.key]"
                  class="rating-slider" :style="{ '--slider-value': (publishForm[dim.key] * 10) + '%' }" />
                <div class="rating-slider-desc">{{ dim.descriptions[publishForm[dim.key]] || '—' }}</div>
              </div>
            </div>
          </div>

          <!-- 选项 -->
          <div class="rating-options">
            <div class="form-group">
              <label>游玩状态</label>
              <select v-model="publishForm.play_status" class="form-input">
                <option value="not_started">未开始</option>
                <option value="in_progress">正在通关</option>
                <option value="finished_one">单线通关</option>
                <option value="finished_main">主线通关</option>
                <option value="finished_all">全线通关</option>
                <option value="dropped">弃坑</option>
              </select>
            </div>
            <div class="form-group">
              <label>推荐程度</label>
              <select v-model="publishForm.recommend" class="form-input">
                <option value="strong_no">强烈不推荐</option>
                <option value="no">不推荐</option>
                <option value="neutral">中立</option>
                <option value="yes">推荐</option>
                <option value="strong_yes">强烈推荐</option>
              </select>
            </div>
            <div class="form-group">
              <label>剧透程度</label>
              <select v-model="publishForm.spoiler_level" class="form-input">
                <option value="none">无剧透</option>
                <option value="portion">部分剧透</option>
                <option value="serious">严重剧透</option>
              </select>
            </div>
          </div>

          <!-- 简评 -->
          <div class="form-group">
            <label>简评</label>
            <textarea v-model="publishForm.short_summary" class="form-input form-textarea" rows="2"
              placeholder="一句话简评..."></textarea>
          </div>

          <!-- 详细评价 -->
          <div class="form-group">
            <label>详细评价</label>
            <textarea v-model="publishForm.full_review" class="form-input form-textarea" rows="5"
              placeholder="写下你的详细评价..."></textarea>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary" @click="closePublishModal">取消</button>
          <button class="btn btn-primary" @click="submitRating">
            {{ editingRating ? '保存修改' : '发布' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Detail Modal -->
    <div v-if="detailRating" class="modal-overlay" @mousedown="detailModalMouseDownInside = false"
      @mouseup.self="handleDetailModalOverlayClick" @contextmenu.stop.prevent>
      <div class="modal-content modal-lg" @mousedown.stop="detailModalMouseDownInside = true">
        <div class="modal-header">
          <h3>{{ detailRating.game_name }}</h3>
          <button class="modal-close" @click="detailRating = null">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="rating-detail-header">
            <div class="rating-detail-left">
              <RadarChart :rating="detailRating" :size="220" :readonly="true" />
              <div class="rating-detail-info">
                <div class="rating-detail-score">
                  <span class="rating-detail-score-value">{{ detailRating.overall.toFixed(1) }}</span>
                  <span class="rating-detail-score-label">/ 10</span>
                </div>
                <div class="rating-detail-tags">
                  <span class="rating-chip" :class="getPlayStatusClass(detailRating.play_status)">
                    {{ getPlayStatusLabel(detailRating.play_status) }}
                  </span>
                  <span class="rating-chip" :class="getRecommendClass(detailRating.recommend)">
                    {{ getRecommendLabel(detailRating.recommend) }}
                  </span>
                  <span class="rating-chip" :class="getSpoilerClass(detailRating.spoiler_level)">
                    {{ getSpoilerLabel(detailRating.spoiler_level) }}
                  </span>
                </div>
                <div class="rating-detail-dates">
                  <div>创建于: {{ formatDate(detailRating.created_at) }}</div>
                  <div>更新于: {{ formatDate(detailRating.updated_at) }}</div>
                </div>
                <div class="rating-detail-actions">
                  <button class="btn btn-secondary btn-sm" @click="editRating(detailRating)">编辑</button>
                  <button class="btn btn-danger btn-sm" @click="deleteRating(detailRating)">删除</button>
                </div>
              </div>
            </div>
            <div class="rating-detail-cover">
              <img v-if="ratingCovers[detailRating.id]" :src="ratingCovers[detailRating.id]" alt="" />
              <div v-else class="rating-detail-cover-placeholder">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
              </div>
            </div>
          </div>

          <div v-if="detailRating.short_summary" class="rating-detail-summary">
            <h4>简评</h4>
            <p>{{ detailRating.short_summary }}</p>
          </div>

          <div v-if="detailRating.full_review" class="rating-detail-review">
            <h4>详细评价</h4>
            <div class="rating-detail-review-text">{{ detailRating.full_review }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Context Menu -->
    <div v-if="contextMenu.visible" class="context-menu"
      :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }" @click.stop>
      <template v-if="contextMenu.rating">
        <button class="context-menu-item" @click="handleContextEdit">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
          </svg>
          编辑评分
        </button>
        <div class="context-menu-divider"></div>
        <button class="context-menu-item context-menu-danger" @click="handleContextDelete">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
          删除评分
        </button>
      </template>
      <template v-else>
        <button class="context-menu-item" @click="handleContextCreate">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          创建评分
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, watch } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import RadarChart from './components/RadarChart.vue';
import { onGameChange } from './bridge';

/* ---------- 维度定义 ---------- */
const dimensions = [
  {
    key: 'art', label: '画面', descriptions: [
      '', '无画面, 或者画的简直不是人', '作画太简单, 或多处崩坏', '画面令人感觉突兀',
      '画面太平凡, 没有一点感觉', '画风一般, 中规中矩', '部分 CG 还是很不错的',
      '整体画面精美, 细节出色', '画面有美学, 部分 CG 堪称经典', '顶尖画师, 顶尖作画',
      '最强作画, 这游戏简直就是艺术'
    ]
  },
  {
    key: 'story', label: '剧情', descriptions: [
      '', '白开水都不如', '剧情很迷惑, 不知所以', '剧情绝大部分比较无聊',
      '剧情一小半部分比较无聊', '剧情一般, 中规中矩', '剧情合理, 有一定的情感',
      '小剧情作, 有点沉浸', '剧情有大惊喜', '剧情非常出色, 百里挑一',
      '简直就是神作, 一辈子都忘不了'
    ]
  },
  {
    key: 'music', label: '音乐', descriptions: [
      '', '没有音乐, 或者纯噪音', 'BGM 完全不合适, 听了出戏', '音乐存在感极低, 记不住任何旋律',
      'BGM 非常普通, 淡而无味', '音乐一般, 基本能配合剧情', '偶尔有不错的 BGM, 气氛还行',
      '整体音乐质量很高, 氛围感强', '有几首 BGM/ED 特别惊艳',
      '音乐非常出色, 结束之后单独去听', '神级 BGM, 直接听哭了'
    ]
  },
  {
    key: 'character', label: '角色', descriptions: [
      '', '这游戏塑造的是鸡, 不是人', '勉强能算是在写人', '很难对这个游戏的角色有印象',
      '部分角色比较无聊, 没什么特色', '角色设定一般, 能接受', '有几个角色还挺有意思',
      '大部分角色有一定魅力, 可以当老婆', '角色个性鲜明, 有必推的人',
      '游戏推完之后好久好久都在想她', '我要和她恋爱一辈子, 立马结婚生孩子'
    ]
  },
  {
    key: 'route', label: '分支', descriptions: [
      '', '没有分支, 单线游戏', '所谓分支只是摆设', '路线设计很单调, 重复度高',
      '部分路线很敷衍', '路线设计中规中矩', '有几个人物路线设计得还不错',
      '各路线剧情都相对完整', '分支路线有惊喜, 体验良好',
      '路线设计非常优秀, 选项合理', '分支和真结局都是神级, 回味无穷'
    ]
  },
  {
    key: 'system', label: '系统', descriptions: [
      '', '系统极其简陋, 甚至有错误', '界面交互非常反人类', '功能少得可怜, 影响游玩体验',
      '系统功能不够完善', '系统一般, 该有的都有', '系统设计比较流程',
      '系统设计丝滑, 功能比较实用', '系统甚至有贴心的功能设计, 提升体验',
      '系统体验极为丝滑, 各方面都很完善', '完美的系统设计, 体验堪比现代大作'
    ]
  },
  {
    key: 'voice', label: '配音', descriptions: [
      '', '没有配音, 不是人配的音', '配音质量极差, 不完整, 影响体验', '配音很敷衍, 听着尴尬',
      '部分角色配音糟糕或无配音', '配音中规中矩, 除男主外都有配音', '部分角色的声优表现出色',
      '整体配音质量不错, 沉浸感强', '声优表现非常亮眼, 完全贴合角色',
      '顶级声优阵容, 听觉享受', '神级演绎, 传奇声优阵容'
    ]
  },
  {
    key: 'replay_value', label: '重玩', descriptions: [
      '', '谁玩第二次谁 **', '玩过一遍就腻了', '重复体验基本没有必要',
      '部分场景想要重玩', '部分人物路线想要重玩', '有些场景值得玩很多次',
      '重玩依旧能有乐趣', '二刷三刷都有新体验',
      '百玩不厌, 每次都有收获', '神作, 一周不看混身难受'
    ]
  },
];

/* ---------- 状态 ---------- */
const ratings = ref([]);
const gameList = ref([]);
const showPublishModal = ref(false);
const detailRating = ref(null);
const editingRating = ref(null);
const publishModalMouseDownInside = ref(false);
const detailModalMouseDownInside = ref(false);

// 右键菜单
const contextMenu = ref({
  x: 0,
  y: 0,
  rating: null,
  visible: false,
});

// Bangumi 搜索相关
const showBgmSearch = ref(false);
const bgmKeyword = ref('');
const bgmResults = ref([]);
const bgmLoading = ref(false);
const bgmSearched = ref(false);
const bgmSelectingId = ref(null);
const bgmSearchKwRef = ref('');
// Bangumi 临时游戏（仅当前会话有效，不进入游戏库）
const bgmGames = ref([]);
// 封面缓存：{ rating_id: data_uri }
const ratingCovers = ref({});
// 排序方式：overall-desc | overall-asc | created-desc | created-asc | name-asc | name-desc
const sortBy = ref('created-desc');

const publishForm = reactive({
  gameId: '',
  gameName: '',
  art: 5,
  story: 5,
  music: 5,
  character: 5,
  route: 5,
  system: 5,
  voice: 5,
  replay_value: 5,
  recommend: 'neutral',
  play_status: 'finished_all',
  spoiler_level: 'none',
  short_summary: '',
  full_review: '',
  cover: '',
});

/* ---------- 计算 ---------- */
const computedOverall = computed(() => {
  const sum = publishForm.art + publishForm.story + publishForm.music + publishForm.character
    + publishForm.route + publishForm.system + publishForm.voice + publishForm.replay_value;
  return Math.round((sum / 8) * 10) / 10;
});

const previewRating = computed(() => ({
  art: publishForm.art,
  story: publishForm.story,
  music: publishForm.music,
  character: publishForm.character,
  route: publishForm.route,
  system: publishForm.system,
  voice: publishForm.voice,
  replay_value: publishForm.replay_value,
}));

// 可选游戏列表：本地游戏 + Bangumi 临时游戏
const allSelectableGames = computed(() => {
  const local = gameList.value.map(g => ({ id: g.id, name: g.name, cover: g.cover || '', isLocal: true }));
  const bgm = bgmGames.value.map(g => ({ id: g.id, name: g.name, cover: g.cover || '', isLocal: false }));
  return [...local, ...bgm];
});

// 排序后的评分列表
const sortedRatings = computed(() => {
  const list = [...ratings.value];
  const cmp = (a, b) => {
    switch (sortBy.value) {
      case 'overall-desc': return b.overall - a.overall;
      case 'overall-asc': return a.overall - b.overall;
      case 'created-desc': return (b.created_at || '').localeCompare(a.created_at || '');
      case 'created-asc': return (a.created_at || '').localeCompare(b.created_at || '');
      case 'name-asc': return (a.game_name || '').localeCompare(b.game_name || '', 'zh-CN');
      case 'name-desc': return (b.game_name || '').localeCompare(a.game_name || '', 'zh-CN');
      default: return 0;
    }
  };
  return list.sort(cmp);
});

// 当前选中游戏的封面预览
const selectedGameCover = computed(() => {
  if (!publishForm.gameId) return '';
  // 先从 Bangumi 临时游戏找
  const bgmGame = bgmGames.value.find(g => g.id === publishForm.gameId);
  if (bgmGame) return bgmGame.cover || '';
  // 再从本地游戏找
  const localGame = gameList.value.find(g => g.id === publishForm.gameId);
  if (localGame) return localGame.cover || '';
  return '';
});

/* ---------- 工具函数 ---------- */
function toast(type, msg) {
  if (window.__kurisuToast) window.__kurisuToast(type, msg);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return dateStr.split(' ')[0];
}

function getPlayStatusLabel(status) {
  const map = {
    not_started: '未开始',
    in_progress: '正在通关',
    finished_one: '单线通关',
    finished_main: '主线通关',
    finished_all: '全线通关',
    dropped: '弃坑',
  };
  return map[status] || status;
}

function getPlayStatusClass(status) {
  const map = {
    not_started: 'rating-chip-default',
    in_progress: 'rating-chip-primary',
    finished_one: 'rating-chip-success',
    finished_main: 'rating-chip-success',
    finished_all: 'rating-chip-success',
    dropped: 'rating-chip-danger',
  };
  return map[status] || 'rating-chip-default';
}

function getRecommendLabel(recommend) {
  const map = {
    strong_no: '强烈不推荐',
    no: '不推荐',
    neutral: '中立',
    yes: '推荐',
    strong_yes: '强烈推荐',
  };
  return map[recommend] || recommend;
}

function getRecommendClass(recommend) {
  const map = {
    strong_no: 'rating-chip-danger',
    no: 'rating-chip-default',
    neutral: 'rating-chip-secondary',
    yes: 'rating-chip-success',
    strong_yes: 'rating-chip-warning',
  };
  return map[recommend] || 'rating-chip-default';
}

function getSpoilerLabel(spoiler) {
  const map = {
    none: '无剧透',
    portion: '部分剧透',
    serious: '严重剧透',
  };
  return map[spoiler] || spoiler;
}

function getSpoilerClass(spoiler) {
  const map = {
    none: 'rating-chip-success',
    portion: 'rating-chip-warning',
    serious: 'rating-chip-danger',
  };
  return map[spoiler] || 'rating-chip-default';
}

/* ---------- 数据加载 ---------- */
async function loadRatings() {
  try {
    const data = await invoke('get_ratings');
    ratings.value = data || [];
    // 加载封面
    await loadRatingCovers();
  } catch (e) {
    console.warn('加载评分失败:', e);
  }
}

// 加载评分卡片封面
async function loadRatingCovers() {
  const covers = {};
  const needLoadIds = [];
  for (const r of ratings.value) {
    if (r.cover) {
      // Bangumi 临时游戏：直接使用保存的 base64 封面
      covers[r.id] = r.cover;
    } else {
      // 本地游戏：通过 game_id 从文件系统读取
      needLoadIds.push({ ratingId: r.id, gameId: r.game_id });
    }
  }
  if (needLoadIds.length > 0) {
    try {
      const gameIds = [...new Set(needLoadIds.map(i => i.gameId))];
      const coversMap = await invoke('get_game_covers', { gameIds });
      for (const item of needLoadIds) {
        if (coversMap[item.gameId]) {
          covers[item.ratingId] = coversMap[item.gameId];
        }
      }
    } catch (e) {
      console.warn('加载评分封面失败:', e);
    }
  }
  ratingCovers.value = covers;
}

function loadGames() {
  if (typeof window !== 'undefined' && window.__kurisuGalGames) {
    gameList.value = window.__kurisuGalGames || [];
  }
}

onMounted(() => {
  loadRatings();
  loadGames();
  // 通过 bridge 监听游戏列表变化
  onGameChange((games) => {
    gameList.value = games;
  });
});

/* ---------- Bangumi 搜索 ---------- */
function toggleBgmSearch() {
  showBgmSearch.value = !showBgmSearch.value;
  if (!showBgmSearch.value) {
    bgmResults.value = [];
    bgmKeyword.value = '';
    bgmSearched.value = false;
  }
}

async function handleBgmSearch() {
  const kw = bgmKeyword.value.trim();
  if (!kw) { toast('warning', '请输入游戏名称'); return; }
  bgmLoading.value = true;
  bgmResults.value = [];
  bgmSearchKwRef.value = kw;
  bgmSearched.value = true;
  try {
    const list = await invoke('search_bangumi', { keyword: kw });
    bgmResults.value = list || [];
    if ((list || []).length === 0) toast('info', '未找到相关游戏');
  } catch (e) {
    toast('error', 'Bangumi 搜索失败: ' + (e?.toString() || ''));
    console.error('Bangumi search error:', e);
  } finally {
    bgmLoading.value = false;
  }
}

async function handleBgmSelect(item) {
  if (bgmSelectingId.value) return;
  bgmSelectingId.value = item.id;
  try {
    // 获取详情和封面
    let fillData = null;
    try {
      fillData = await Promise.race([
        invoke('fetch_bangumi_game', { subjectId: item.id, keyword: bgmSearchKwRef.value || null }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('获取超时(15s)')), 15_000)),
      ]);
    } catch (fetchErr) {
      console.warn('[RatingApp] fetch_bangumi_game failed, using search cache:', fetchErr);
      let coverBase64 = '';
      const coverUrl = item.image_large || item.image;
      if (coverUrl) {
        try {
          coverBase64 = await Promise.race([
            invoke('download_bangumi_cover', { imageUrl: coverUrl }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('封面下载超时')), 10_000)),
          ]);
        } catch (coverErr) {
          console.warn('[RatingApp] fallback cover download failed:', coverErr);
        }
      }
      fillData = {
        name: item.name || '',
        name_cn: item.name_cn || '',
        cover: coverBase64,
      };
    }
    if (!fillData || (!fillData.name && !fillData.name_cn)) {
      toast('warning', '获取的游戏数据为空');
      return;
    }
    const displayName = fillData.name_cn || fillData.name;
    const gameId = `bgm_${item.id}_${Date.now()}`;
    // 添加到临时游戏列表
    bgmGames.value = [...bgmGames.value, {
      id: gameId,
      name: displayName,
      cover: fillData.cover || '',
    }];
    // 自动选中
    publishForm.gameId = gameId;
    publishForm.gameName = displayName;
    publishForm.cover = fillData.cover || '';
    toast('success', `已添加「${displayName}」`);
    // 收起搜索
    showBgmSearch.value = false;
    bgmResults.value = [];
    bgmKeyword.value = '';
    bgmSearched.value = false;
  } catch (e) {
    toast('error', '添加失败: ' + (e?.toString() || ''));
  } finally {
    bgmSelectingId.value = null;
  }
}

/* ---------- 发布/编辑 ---------- */
function openPublishModal() {
  editingRating.value = null;
  resetPublishForm();
  publishModalMouseDownInside.value = false;
  showPublishModal.value = true;
}

function closePublishModal() {
  showPublishModal.value = false;
  editingRating.value = null;
  resetPublishForm();
}

function resetPublishForm() {
  publishForm.gameId = '';
  publishForm.gameName = '';
  publishForm.art = 5;
  publishForm.story = 5;
  publishForm.music = 5;
  publishForm.character = 5;
  publishForm.route = 5;
  publishForm.system = 5;
  publishForm.voice = 5;
  publishForm.replay_value = 5;
  publishForm.recommend = 'neutral';
  publishForm.play_status = 'finished_all';
  publishForm.spoiler_level = 'none';
  publishForm.short_summary = '';
  publishForm.full_review = '';
  publishForm.cover = '';
  // 重置 Bangumi 搜索状态
  showBgmSearch.value = false;
  bgmResults.value = [];
  bgmKeyword.value = '';
  bgmSearched.value = false;
}

function handlePublishModalOverlayClick() {
  if (!publishModalMouseDownInside.value) {
    closePublishModal();
  }
}

function handleDetailModalOverlayClick() {
  if (!detailModalMouseDownInside.value) {
    detailRating.value = null;
  }
}

watch(() => publishForm.gameId, (newId) => {
  if (!newId) {
    publishForm.gameName = '';
    publishForm.cover = '';
    return;
  }
  // 先从 Bangumi 临时游戏找
  const bgmGame = bgmGames.value.find(g => g.id === newId);
  if (bgmGame) {
    publishForm.gameName = bgmGame.name;
    publishForm.cover = bgmGame.cover || '';
    return;
  }
  // 再从本地游戏找
  const localGame = gameList.value.find(g => g.id === newId);
  if (localGame) {
    publishForm.gameName = localGame.name;
    publishForm.cover = ''; // 本地游戏不传 cover，从文件系统读取
  }
});

async function submitRating() {
  if (!publishForm.gameId) {
    toast('warning', '请选择游戏');
    return;
  }

  try {
    if (editingRating.value) {
      // 更新
      const updated = await invoke('update_rating', {
        id: editingRating.value.id,
        art: publishForm.art,
        story: publishForm.story,
        music: publishForm.music,
        character: publishForm.character,
        route: publishForm.route,
        system: publishForm.system,
        voice: publishForm.voice,
        replayValue: publishForm.replay_value,
        overall: computedOverall.value,
        recommend: publishForm.recommend,
        playStatus: publishForm.play_status,
        spoilerLevel: publishForm.spoiler_level,
        shortSummary: publishForm.short_summary || null,
        fullReview: publishForm.full_review || null,
        cover: publishForm.cover || null,
      });
      // 更新本地列表
      const idx = ratings.value.findIndex(r => r.id === updated.id);
      if (idx >= 0) ratings.value[idx] = updated;
      if (detailRating.value?.id === updated.id) detailRating.value = updated;
      // 更新封面缓存
      if (updated.cover) {
        ratingCovers.value[updated.id] = updated.cover;
      } else {
        // 本地游戏：从文件系统加载
        try {
          const coversMap = await invoke('get_game_covers', { gameIds: [updated.game_id] });
          if (coversMap[updated.game_id]) {
            ratingCovers.value[updated.id] = coversMap[updated.game_id];
          }
        } catch (e) { /* ignore */ }
      }
      toast('success', '评分已更新');
    } else {
      // 新建
      const rating = await invoke('create_rating', {
        gameId: publishForm.gameId,
        gameName: publishForm.gameName,
        art: publishForm.art,
        story: publishForm.story,
        music: publishForm.music,
        character: publishForm.character,
        route: publishForm.route,
        system: publishForm.system,
        voice: publishForm.voice,
        replayValue: publishForm.replay_value,
        overall: computedOverall.value,
        recommend: publishForm.recommend,
        playStatus: publishForm.play_status,
        spoilerLevel: publishForm.spoiler_level,
        shortSummary: publishForm.short_summary || null,
        fullReview: publishForm.full_review || null,
        cover: publishForm.cover || null,
      });
      ratings.value = [rating, ...ratings.value];
      // 加载新评分的封面
      if (rating.cover) {
        ratingCovers.value[rating.id] = rating.cover;
      } else {
        // 本地游戏：从文件系统加载
        try {
          const coversMap = await invoke('get_game_covers', { gameIds: [rating.game_id] });
          if (coversMap[rating.game_id]) {
            ratingCovers.value[rating.id] = coversMap[rating.game_id];
          }
        } catch (e) { /* ignore */ }
      }
      toast('success', '评分已发布');
    }
    closePublishModal();
    // 重新加载评分数据确保界面与后端同步
    await loadRatings();
  } catch (e) {
    toast('error', '操作失败: ' + e.toString());
  }
}

function editRating(rating) {
  editingRating.value = rating;
  publishForm.gameId = rating.game_id;
  publishForm.gameName = rating.game_name;
  publishForm.art = rating.art;
  publishForm.story = rating.story;
  publishForm.music = rating.music;
  publishForm.character = rating.character;
  publishForm.route = rating.route;
  publishForm.system = rating.system;
  publishForm.voice = rating.voice;
  publishForm.replay_value = rating.replay_value;
  publishForm.overall = rating.overall;
  publishForm.recommend = rating.recommend;
  publishForm.play_status = rating.play_status;
  publishForm.spoiler_level = rating.spoiler_level;
  publishForm.short_summary = rating.short_summary || '';
  publishForm.full_review = rating.full_review || '';
  publishForm.cover = rating.cover || '';
  detailRating.value = null;
  publishModalMouseDownInside.value = false;
  showPublishModal.value = true;
}

/* ---------- 删除 ---------- */
async function deleteRating(rating) {
  if (!confirm(`确定删除对「${rating.game_name}」的评分？`)) return;
  try {
    await invoke('delete_rating', { id: rating.id });
    // 清理封面缓存
    delete ratingCovers.value[rating.id];
    if (detailRating.value?.id === rating.id) detailRating.value = null;
    toast('success', '评分已删除');
    // 重新加载评分数据确保界面与后端同步
    await loadRatings();
  } catch (e) {
    toast('error', '删除失败: ' + e.toString());
  }
}

/* ---------- 右键菜单 ---------- */
function handleContextMenu(e) {
  e.preventDefault();
  const target = e.target;
  const card = target.closest('.rating-card');
  if (card) {
    const ratingId = card.dataset.ratingId;
    const rating = ratings.value.find(r => r.id === ratingId);
    if (rating) {
      contextMenu.value = {
        x: e.clientX,
        y: e.clientY,
        rating,
        visible: true,
      };
    }
  } else {
    contextMenu.value = {
      x: e.clientX,
      y: e.clientY,
      rating: null,
      visible: true,
    };
  }
}

function closeContextMenu() {
  contextMenu.value.visible = false;
}

function handleContextEdit() {
  if (contextMenu.value.rating) {
    editRating(contextMenu.value.rating);
    closeContextMenu();
  }
}

function handleContextDelete() {
  if (contextMenu.value.rating) {
    deleteRating(contextMenu.value.rating);
    closeContextMenu();
  }
}

function handleContextCreate() {
  openPublishModal();
  closeContextMenu();
}

/* ---------- 详情 ---------- */
function openDetail(rating) {
  detailRating.value = rating;
  detailModalMouseDownInside.value = false;
}
</script>

<style scoped>
/* Scoped styles will be in components.css */
</style>
